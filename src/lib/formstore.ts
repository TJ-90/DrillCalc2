/**
 * Rules for the saved-form store, kept free of React and AsyncStorage so jest
 * can prove them. src/store/forms.ts is the shell that applies them.
 */

export interface Entry {
  values: Record<string, string>;
  /** Epoch ms when the whole form was last confirmed current: created, or kept. */
  checkedAt: number;
}
export type Saved = Record<string, Entry>;

// Pump rates and shut-in readings are retaken every tour; six hours is well inside one.
// Measured from the last check of the whole form, not from the last edit.
export const STALE_AFTER_MS = 6 * 60 * 60 * 1000;

function isEntry(x: unknown): x is Entry {
  if (!x || typeof x !== "object") return false;
  const e = x as Partial<Entry>;
  return (
    typeof e.checkedAt === "number" &&
    Number.isFinite(e.checkedAt) &&
    !!e.values &&
    typeof e.values === "object" &&
    !Array.isArray(e.values)
  );
}

/** Parse raw storage text. undefined = not a valid JSON object (corrupt). Bad-shape entries are dropped. */
export function parseSaved(raw: string | null): Saved | undefined {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return undefined;
  const out: Saved = {};
  for (const [id, entry] of Object.entries(parsed as Record<string, unknown>)) {
    if (isEntry(entry)) out[id] = entry;
  }
  return out;
}

/**
 * When the saved values were last checked, if that was long enough ago to doubt them.
 * A negative age means the device clock moved back, so the age cannot be trusted.
 */
export function staleStamp(entry: Entry | undefined, now: number): number | undefined {
  if (!entry) return undefined;
  const age = now - entry.checkedAt;
  return age > STALE_AFTER_MS || age < 0 ? entry.checkedAt : undefined;
}

/** Keys whose type is narrower than string (unions). */
export type EnumKeys<T> = { [K in keyof T]: string extends T[K] ? never : K }[keyof T];

export interface FormRules<T> {
  /** Never written to disk. Kept in memory for the session only. */
  volatile?: readonly (keyof T)[];
  /** Every union-typed field lists its legal values; a stored value outside the list falls back to the default. */
  allowed: { [K in EnumKeys<T>]: readonly T[K][] };
}

/**
 * Starting values for a form: defaults, overlaid by stored (non-volatile keys only,
 * strings only, enum fields only when in `allowed`), overlaid by session values.
 */
export function restoreValues<T extends Record<string, string>>(
  defaults: T,
  stored: Record<string, string> | undefined,
  session: Record<string, string> | undefined,
  rules: FormRules<T>,
): T {
  const volatile = new Set<string>((rules.volatile ?? []) as readonly string[]);
  const allowed = rules.allowed as Record<string, readonly string[] | undefined>;
  const out: Record<string, string> = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const legal = allowed[key];
    const fits = (value: unknown): value is string =>
      typeof value === "string" && (!legal || legal.includes(value));
    const fromDisk = stored?.[key];
    if (!volatile.has(key) && fits(fromDisk)) out[key] = fromDisk;
    const fromSession = session?.[key];
    if (fits(fromSession)) out[key] = fromSession;
  }
  return out as T;
}

/** Split current values into the part that may be written to disk and the session-only part. */
export function splitValues<T extends Record<string, string>>(
  values: T,
  rules: FormRules<T>,
): { persisted: Record<string, string>; session: Record<string, string> } {
  const volatile = new Set<string>((rules.volatile ?? []) as readonly string[]);
  const persisted: Record<string, string> = {};
  const session: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    (volatile.has(key) ? session : persisted)[key] = value;
  }
  return { persisted, session };
}

/**
 * After a late successful disk read: disk entries for ids memory does not hold and
 * the user did not reset. Memory wins on conflict.
 */
export function mergeDisk(memory: Saved, disk: Saved, removed: ReadonlySet<string>): Saved {
  const out: Saved = {};
  for (const [id, entry] of Object.entries(disk)) {
    if (!removed.has(id)) out[id] = entry;
  }
  return { ...out, ...memory };
}

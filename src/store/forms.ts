/**
 * Calculator inputs, saved per screen so a driller never retypes after the
 * app is backgrounded or killed. One AsyncStorage blob; memory is the source
 * of truth and writes are debounced. A form whose last edit is older than
 * STALE_AFTER_MS is flagged so the screen can ask whether to keep it.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

const KEY = "drillcalc.forms.v1";
const DEBOUNCE_MS = 300;
// Pump rates and shut-in readings are retaken every tour; six hours is well inside one.
const STALE_AFTER_MS = 6 * 60 * 60 * 1000;

interface Entry {
  values: Record<string, string>;
  /** Epoch ms of the last edit. */
  savedAt: number;
}
type Saved = Record<string, Entry>;

let saved: Saved = {};
let timer: ReturnType<typeof setTimeout> | undefined;

function flush() {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
}

function schedule() {
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(flush, DEBOUNCE_MS);
}

// A kill before the debounce fires would lose the last edits.
AppState.addEventListener("change", (state) => {
  if (state !== "active" && timer !== undefined) flush();
});

/** Read saved forms. Call once at startup, before any screen mounts. */
export async function loadForms(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const [id, entry] of Object.entries(parsed as Record<string, unknown>)) {
        if (!isEntry(entry)) continue;
        saved[id] = entry;
      }
    }
  } catch {}
}

function isEntry(x: unknown): x is Entry {
  if (!x || typeof x !== "object") return false;
  const e = x as Partial<Entry>;
  return (
    typeof e.savedAt === "number" &&
    Number.isFinite(e.savedAt) &&
    !!e.values &&
    typeof e.values === "object" &&
    !Array.isArray(e.values)
  );
}

/** When the saved values were last edited, if that was long enough ago to doubt them. */
function staleStamp(id: string): number | undefined {
  const entry = saved[id];
  return entry && Date.now() - entry.savedAt > STALE_AFTER_MS ? entry.savedAt : undefined;
}

function initial<T extends Record<string, string>>(id: string, defaults: T): T {
  const stored = saved[id]?.values;
  if (!stored) return defaults;
  const out: Record<string, string> = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const value = stored[key];
    if (typeof value === "string") out[key] = value;
  }
  return out as T;
}

export function useForm<T extends Record<string, string>>(
  id: string,
  defaults: T,
): {
  v: T;
  set: <K extends keyof T>(key: K) => (value: T[K]) => void;
  patch: (values: Partial<T>) => void;
  reset: () => void;
  /** When the shown values were last edited, while that is stale and the user has neither kept nor reset them. */
  restoredAt: number | undefined;
  keep: () => void;
} {
  const [v, setV] = useState<T>(() => initial(id, defaults));
  const [restoredAt, setRestoredAt] = useState(() => staleStamp(id));
  // Handlers read the latest values here so two edits in one tick both land.
  const latest = useRef(v);

  // An app left open overnight and then foregrounded has no remount to notice it.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") setRestoredAt(staleStamp(id));
    });
    return () => sub.remove();
  }, [id]);

  const commit = (next: T) => {
    latest.current = next;
    setV(next);
    // Untouched neighbours are still old, so editing one field must not hide the notice.
    saved[id] = { values: next, savedAt: staleStamp(id) ?? Date.now() };
    schedule();
  };

  const keep = () => {
    const entry = saved[id];
    if (entry) {
      entry.savedAt = Date.now();
      schedule();
    }
    setRestoredAt(undefined);
  };

  return {
    v,
    set: (key) => (value) => commit({ ...latest.current, [key]: value }),
    patch: (values) => commit({ ...latest.current, ...values }),
    reset: () => {
      latest.current = defaults;
      setV(defaults);
      delete saved[id];
      schedule();
      setRestoredAt(undefined);
    },
    restoredAt,
    keep,
  };
}

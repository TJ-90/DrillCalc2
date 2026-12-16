/**
 * Calculator inputs, saved per screen so a driller never retypes after the
 * app is backgrounded or killed. One AsyncStorage blob; memory is the source
 * of truth and writes are debounced.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRef, useState } from "react";
import { AppState } from "react-native";

const KEY = "drillcalc.forms.v1";
const DEBOUNCE_MS = 300;

interface Entry {
  values: Record<string, string>;
  /** Epoch ms of the last edit. */
  savedAt: number;
}
type Saved = Record<string, Entry>;

let saved: Saved = {};
/** Forms still showing values read from disk at startup, with when they were saved. */
const restored = new Map<string, number>();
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
        restored.set(id, entry.savedAt);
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
  /** Set while the form shows values from disk that the user has neither kept nor reset. */
  restoredAt: number | undefined;
  keep: () => void;
} {
  const [v, setV] = useState<T>(() => initial(id, defaults));
  const [, rerender] = useState(0);
  // Handlers read the latest values here so two edits in one tick both land.
  const latest = useRef(v);

  const commit = (next: T) => {
    latest.current = next;
    setV(next);
    saved[id] = { values: next, savedAt: Date.now() };
    schedule();
  };

  const keep = () => {
    if (restored.delete(id)) rerender((n) => n + 1);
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
      keep();
    },
    restoredAt: restored.get(id),
    keep,
  };
}

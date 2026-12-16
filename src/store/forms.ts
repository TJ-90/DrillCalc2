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

type Saved = Record<string, Record<string, string>>;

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
      saved = parsed as Saved;
    }
  } catch {}
}

function initial<T extends Record<string, string>>(id: string, defaults: T): T {
  const stored = saved[id];
  if (!stored || typeof stored !== "object") return defaults;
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
} {
  const [v, setV] = useState<T>(() => initial(id, defaults));
  // Handlers read the latest values here so two edits in one tick both land.
  const latest = useRef(v);

  const commit = (next: T) => {
    latest.current = next;
    setV(next);
    saved[id] = next;
    schedule();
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
    },
  };
}

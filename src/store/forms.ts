/**
 * Calculator inputs, saved per screen so a driller never retypes after the
 * app is backgrounded or killed. One AsyncStorage blob; memory is the source
 * of truth and writes are debounced. A form not explicitly checked (created,
 * or kept by the user) within STALE_AFTER_MS is flagged so the screen can ask.
 * Editing one field does not verify the others, so edits never move the clock.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  type EnumKeys,
  type FormRules,
  type Saved,
  mergeDisk,
  parseSaved,
  restoreValues,
  splitValues,
  staleStamp,
} from "@/lib/formstore";

const KEY = "drillcalc.forms.v2";
// v1 was written only by pre-release builds and may hold shut-in readings; delete it, never migrate it.
const LEGACY_KEY = "drillcalc.forms.v1";
const DEBOUNCE_MS = 300;
const RECHECK_MS = 60 * 1000;

let saved: Saved = {};
// Volatile fields (see FormRules). Memory only: never serialized, gone when the app closes.
const sessionValues: Record<string, Record<string, string>> = {};
let timer: ReturnType<typeof setTimeout> | undefined;

// False until storage has been read once. Writing before that would replace
// every other screen's saved inputs with whatever this session happens to hold.
let diskRead = false;
// Ids reset while diskRead is false, so the late read does not bring them back.
const removed = new Set<string>();

/** Fold a successful read of storage into memory. Memory wins on conflict. */
function adopt(disk: Saved) {
  saved = mergeDisk(saved, disk, removed);
  removed.clear();
  diskRead = true;
}

async function flush() {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  if (!diskRead) {
    try {
      // Unparseable text holds nothing to recover; replacing it is fine.
      const disk = parseSaved(await AsyncStorage.getItem(KEY)) ?? {};
      // Another flush may have adopted while this one waited; adopting twice
      // would bring back a form reset in between.
      if (!diskRead) adopt(disk);
    } catch {
      // Never overwrite a blob we could not read. The next edit tries again.
      return;
    }
  }
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
}

function schedule() {
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(flush, DEBOUNCE_MS);
}

// A kill before the debounce fires would lose the last edits.
AppState.addEventListener("change", (state) => {
  if (state !== "active" && timer !== undefined) void flush();
});

/** Read saved forms. Call once at startup, before any screen mounts. */
export async function loadForms(): Promise<void> {
  AsyncStorage.removeItem(LEGACY_KEY).catch(() => {});
  try {
    adopt(parseSaved(await AsyncStorage.getItem(KEY)) ?? {});
  } catch {
    // diskRead stays false; the first flush reads again before writing.
  }
}

export function useForm<T extends Record<string, string>>(
  id: string,
  defaults: T,
  // A union-typed field must list its legal values, so a bad saved one cannot reach the screen.
  ...[rules]: [EnumKeys<T>] extends [never] ? [rules?: FormRules<T>] : [rules: FormRules<T>]
): {
  v: T;
  set: <K extends keyof T>(key: K) => (value: T[K]) => void;
  patch: (values: Partial<T>) => void;
  reset: () => void;
  /** When the shown values were last checked, while that is stale and the user has neither kept nor reset them. */
  restoredAt: number | undefined;
  /** The shown values are current: save them as checked now. */
  keep: () => void;
} {
  const formRules = rules ?? ({ allowed: {} } as FormRules<T>);
  const [v, setV] = useState<T>(() =>
    restoreValues(defaults, saved[id]?.values, sessionValues[id], formRules),
  );
  const [restoredAt, setRestoredAt] = useState(() => staleStamp(saved[id], Date.now()));
  // Handlers read the latest values here so two edits in one tick both land.
  const latest = useRef(v);

  // No remount happens when the app is foregrounded after a night, or left
  // awake in the foreground (no AppState event), so re-check on both.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") setRestoredAt(staleStamp(saved[id], Date.now()));
    });
    const tick = setInterval(() => setRestoredAt(staleStamp(saved[id], Date.now())), RECHECK_MS);
    return () => {
      sub.remove();
      clearInterval(tick);
    };
  }, [id]);

  const commit = (next: T) => {
    latest.current = next;
    setV(next);
    // An edit does not verify the untouched fields, so it keeps the old check time.
    const { persisted, session } = splitValues(next, formRules);
    saved[id] = { values: persisted, checkedAt: saved[id]?.checkedAt ?? Date.now() };
    sessionValues[id] = session;
    schedule();
  };

  const keep = () => {
    // Write what the screen shows, not whatever memory holds: a late disk read
    // may have put values there the user never saw.
    const { persisted, session } = splitValues(latest.current, formRules);
    saved[id] = { values: persisted, checkedAt: Date.now() };
    sessionValues[id] = session;
    schedule();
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
      delete sessionValues[id];
      if (!diskRead) removed.add(id);
      schedule();
      setRestoredAt(undefined);
    },
    restoredAt,
    keep,
  };
}

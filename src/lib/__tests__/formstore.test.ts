import { describe, expect, test } from "@jest/globals";
import {
  STALE_AFTER_MS,
  mergeDisk,
  parseSaved,
  restoreValues,
  splitValues,
  staleStamp,
  type FormRules,
  type Saved,
} from "../formstore";

const DEFAULTS = {
  mode: "vertical" as "vertical" | "directional",
  tvd: "10000",
  sidpp: "",
  scr: "",
};
const RULES: FormRules<typeof DEFAULTS> = {
  volatile: ["sidpp", "scr"],
  allowed: { mode: ["vertical", "directional"] },
};

describe("splitValues", () => {
  test("volatile keys never reach the persisted part", () => {
    const { persisted, session } = splitValues(
      { mode: "directional", tvd: "9000", sidpp: "450", scr: "800" },
      RULES,
    );
    expect(persisted).toEqual({ mode: "directional", tvd: "9000" });
    expect(session).toEqual({ sidpp: "450", scr: "800" });
  });

  test("no volatile list persists everything", () => {
    const { persisted, session } = splitValues(DEFAULTS, { allowed: RULES.allowed });
    expect(Object.keys(persisted).sort()).toEqual(["mode", "scr", "sidpp", "tvd"]);
    expect(session).toEqual({});
  });
});

describe("restoreValues", () => {
  test("volatile keys in stored are not restored", () => {
    const out = restoreValues(DEFAULTS, { tvd: "9000", sidpp: "450" }, undefined, RULES);
    expect(out.tvd).toBe("9000");
    expect(out.sidpp).toBe("");
  });

  test("session values are restored, including volatile ones", () => {
    const out = restoreValues(DEFAULTS, { tvd: "9000" }, { sidpp: "450" }, RULES);
    expect(out).toEqual({ mode: "vertical", tvd: "9000", sidpp: "450", scr: "" });
  });

  test("session wins over stored", () => {
    const out = restoreValues(DEFAULTS, { tvd: "9000" }, { tvd: "8000" }, RULES);
    expect(out.tvd).toBe("8000");
  });

  test.each([
    ["outside allowed", "sideways", "vertical"],
    ["inside allowed", "directional", "directional"],
  ])("enum value %s", (_name, stored, expected) => {
    expect(restoreValues(DEFAULTS, { mode: stored }, undefined, RULES).mode).toBe(expected);
  });

  test("non-string stored value is ignored", () => {
    const bad = { tvd: 9000, mode: null } as unknown as Record<string, string>;
    const out = restoreValues(DEFAULTS, bad, undefined, RULES);
    expect(out.tvd).toBe("10000");
    expect(out.mode).toBe("vertical");
  });

  test("unknown stored key is dropped", () => {
    const out = restoreValues(DEFAULTS, { removedField: "x" }, undefined, RULES);
    expect(out).toEqual(DEFAULTS);
    expect("removedField" in out).toBe(false);
  });

  test("nothing stored gives the defaults", () => {
    expect(restoreValues(DEFAULTS, undefined, undefined, RULES)).toEqual(DEFAULTS);
  });
});

describe("parseSaved", () => {
  const good = { values: { a: "1" }, checkedAt: 1000 };

  test.each([
    ["null", null],
    ["empty string", ""],
  ])("%s means nothing saved yet", (_name, raw) => {
    expect(parseSaved(raw)).toEqual({});
  });

  test.each([
    ["JSON null", "null"],
    ["JSON array", "[]"],
    ["JSON number", "5"],
    ["truncated JSON", '{"killsheet":{"values":{"tvd":"10'],
  ])("%s is corrupt", (_name, raw) => {
    expect(parseSaved(raw)).toBeUndefined();
  });

  test("old-shape entry is dropped, good entry kept", () => {
    const raw = JSON.stringify({ old: { values: { a: "1" }, savedAt: 5 }, good });
    expect(parseSaved(raw)).toEqual({ good });
  });

  test("entry with non-finite or missing fields is dropped", () => {
    const raw = JSON.stringify({
      noValues: { checkedAt: 1 },
      arrayValues: { values: [], checkedAt: 1 },
      strStamp: { values: {}, checkedAt: "1" },
      ok: good,
    });
    expect(Object.keys(parseSaved(raw) ?? {})).toEqual(["ok"]);
  });
});

describe("staleStamp", () => {
  const now = 10 * STALE_AFTER_MS;
  const at = (age: number) => ({ values: {}, checkedAt: now - age });

  test.each([
    ["fresh", at(1000), false],
    ["exactly at the limit", at(STALE_AFTER_MS), false],
    ["older than six hours", at(STALE_AFTER_MS + 1), true],
    ["clock moved back (negative age)", at(-1), true],
  ])("%s", (_name, entry, stale) => {
    expect(staleStamp(entry, now)).toBe(stale ? entry.checkedAt : undefined);
  });

  test("no entry is not stale", () => {
    expect(staleStamp(undefined, now)).toBeUndefined();
  });
});

describe("mergeDisk", () => {
  const e = (checkedAt: number, v = "x"): Saved[string] => ({ values: { k: v }, checkedAt });

  test("memory wins on conflict", () => {
    const out = mergeDisk({ a: e(2, "mem") }, { a: e(1, "disk") }, new Set());
    expect(out.a.values.k).toBe("mem");
  });

  test("disk-only id is added", () => {
    const out = mergeDisk({ a: e(2) }, { b: e(1) }, new Set());
    expect(Object.keys(out).sort()).toEqual(["a", "b"]);
  });

  test("an id the user reset is not resurrected", () => {
    const out = mergeDisk({}, { a: e(1), b: e(1) }, new Set(["a"]));
    expect(Object.keys(out)).toEqual(["b"]);
  });

  test("does not mutate its inputs", () => {
    const memory = { a: e(2) };
    mergeDisk(memory, { b: e(1) }, new Set());
    expect(Object.keys(memory)).toEqual(["a"]);
  });
});

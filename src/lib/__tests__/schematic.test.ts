import { describe, expect, it } from "@jest/globals";
import { wellSchematic } from "../schematic";
import type { HoleSection, StringComponent } from "../well";

const pipe = (odIn: number, lengthFt: number): StringComponent => ({
  name: "p",
  odIn,
  idIn: odIn - 1,
  weightPpf: 10,
  lengthFt,
});

// Mirrors DEFAULT_WELL; the store imports AsyncStorage, which jest cannot load.
const DEFAULT_WELL: { string: StringComponent[]; holes: HoleSection[] } = {
  string: [
    { name: "DP", odIn: 5, idIn: 4.276, weightPpf: 19.5, lengthFt: 8400 },
    { name: "HWDP", odIn: 5, idIn: 3.0, weightPpf: 49.3, lengthFt: 600 },
    { name: "DC", odIn: 6.5, idIn: 2.8125, weightPpf: 91.6, lengthFt: 600 },
  ],
  holes: [
    { name: "casing", idIn: 8.681, bottomMd: 5000, cased: true },
    { name: "open hole", idIn: 8.5, bottomMd: 9600, cased: false },
  ],
};

describe("wellSchematic", () => {
  it("draws the default well", () => {
    const w = wellSchematic(DEFAULT_WELL.string, DEFAULT_WELL.holes);
    expect(w.totalMd).toBe(9600);
    expect(w.holes).toHaveLength(2);
    expect(w.holes[0]).toMatchObject({ top: 0, cased: true });
    expect(w.holes[0].bottom).toBeCloseTo(5000 / 9600);
    expect(w.holes[0].width).toBeCloseTo(1);
    expect(w.holes[1]).toMatchObject({ bottom: 1, cased: false });
    expect(w.holes[1].top).toBeCloseTo(5000 / 9600);
    expect(w.holes[1].width).toBeCloseTo(8.5 / 8.681);
    expect(w.pipes).toHaveLength(3);
    expect(w.pipes[0].width).toBeCloseTo(5 / 8.681);
    expect(w.pipes[2].bottom).toBeCloseTo(1);
    expect(w.bit).toBeCloseTo(1);
    expect(w.marks).toEqual([
      { at: 5000 / 9600, md: 5000 },
      { at: 1, md: 9600 },
    ]);
  });

  it("keeps the bit above TD and labels both depths", () => {
    const holes: HoleSection[] = [{ name: "oh", idIn: 8.5, bottomMd: 10000, cased: false }];
    const w = wellSchematic([pipe(5, 6000)], holes);
    expect(w.totalMd).toBe(10000);
    expect(w.bit).toBeCloseTo(0.6);
    expect(w.marks.map((m) => m.md)).toEqual([6000, 10000]);
  });

  it("extends the drawing to a bit below the deepest hole", () => {
    const holes: HoleSection[] = [{ name: "oh", idIn: 8.5, bottomMd: 5000, cased: false }];
    const w = wellSchematic([pipe(5, 8000)], holes);
    expect(w.totalMd).toBe(8000);
    expect(w.bit).toBe(1);
  });

  it("sizes pipes against the widest pipe when there are no holes", () => {
    const w = wellSchematic([pipe(5, 1000), pipe(8, 500)], []);
    expect(w.totalMd).toBe(1500);
    expect(w.holes).toEqual([]);
    expect(w.pipes[0].width).toBeCloseTo(5 / 8);
    expect(w.pipes[1].width).toBe(1);
    expect(w.marks).toEqual([{ at: 1, md: 1500 }]);
  });

  it("clamps a pipe wider than the hole", () => {
    const holes: HoleSection[] = [{ name: "oh", idIn: 4, bottomMd: 1000, cased: false }];
    expect(wellSchematic([pipe(6, 1000)], holes).pipes[0].width).toBe(1);
  });

  it("draws nothing for an empty well", () => {
    expect(wellSchematic([], [])).toEqual({ totalMd: 0, holes: [], pipes: [], bit: 0, marks: [] });
  });

  it("draws holes with no string and skips zero-length bands", () => {
    const holes: HoleSection[] = [
      { name: "a", idIn: 8, bottomMd: 0, cased: true },
      { name: "b", idIn: 8, bottomMd: 2000, cased: false },
    ];
    const w = wellSchematic([pipe(5, 0)], holes);
    expect(w.holes).toHaveLength(1);
    expect(w.pipes).toEqual([]);
    expect(w.bit).toBe(0);
    expect(w.marks).toEqual([{ at: 1, md: 2000 }]);
  });

  it("keeps TD and drops a shallower mark closer than 8% to it", () => {
    const holes: HoleSection[] = [
      { name: "a", idIn: 12, bottomMd: 9400, cased: true },
      { name: "b", idIn: 8, bottomMd: 10000, cased: false },
    ];
    const w = wellSchematic([pipe(5, 10000)], holes);
    expect(w.marks).toEqual([{ at: 1, md: 10000 }]);
  });

  it("keeps a shallow mark near surface when it clears the next one", () => {
    const holes: HoleSection[] = [
      { name: "a", idIn: 12, bottomMd: 300, cased: true },
      { name: "b", idIn: 8, bottomMd: 10000, cased: false },
    ];
    const w = wellSchematic([pipe(5, 9990)], holes);
    expect(w.marks.map((m) => m.md)).toEqual([300, 10000]);
  });

  it("sorts unordered holes", () => {
    const holes: HoleSection[] = [
      { name: "b", idIn: 8, bottomMd: 6000, cased: false },
      { name: "a", idIn: 10, bottomMd: 2000, cased: true },
    ];
    const w = wellSchematic([], holes);
    expect(w.holes.map((h) => h.cased)).toEqual([true, false]);
  });
});

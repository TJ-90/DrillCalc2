/**
 * Geometry for the well schematic: depth bands as fractions of the drawn
 * depth, so the view can place them with percent styles.
 */
import { HoleSection, StringComponent, stringBottomMd } from "./well";

/** top/bottom are fractions of `totalMd`; width is a fraction of the widest hole ID. */
export interface SchematicBand {
  top: number;
  bottom: number;
  width: number;
}

export interface WellSchematic {
  /** max(deepest hole bottom, bit depth). 0 when there is nothing to draw. */
  totalMd: number;
  holes: (SchematicBand & { cased: boolean })[];
  pipes: SchematicBand[];
  /** Depth fraction of the bit */
  bit: number;
  /** Labelled depths: each hole bottom, plus the bit. Sorted by depth. */
  marks: { at: number; md: number }[];
}

/** Labels closer than this fraction of the drawn depth would overlap. */
const MIN_MARK_GAP = 0.08;

export function wellSchematic(string: StringComponent[], holes: HoleSection[]): WellSchematic {
  const sorted = [...holes].sort((a, b) => a.bottomMd - b.bottomMd);
  const bitMd = stringBottomMd(string);
  const holeBottom = sorted.length > 0 ? sorted[sorted.length - 1].bottomMd : 0;
  const totalMd = Math.max(holeBottom, bitMd);
  if (totalMd <= 0) return { totalMd: 0, holes: [], pipes: [], bit: 0, marks: [] };

  const widestHole = Math.max(0, ...sorted.map((h) => h.idIn));
  const widestPipe = Math.max(0, ...string.map((c) => c.odIn));
  const reference = widestHole > 0 ? widestHole : widestPipe;
  const ratio = (diameter: number) => (reference > 0 ? Math.min(1, diameter / reference) : 0);

  const holeBands: WellSchematic["holes"] = [];
  let prev = 0;
  for (const h of sorted) {
    if (h.bottomMd > prev) {
      holeBands.push({
        top: prev / totalMd,
        bottom: h.bottomMd / totalMd,
        width: ratio(h.idIn),
        cased: h.cased,
      });
      prev = h.bottomMd;
    }
  }

  const pipes: SchematicBand[] = [];
  let depth = 0;
  for (const c of string) {
    if (c.lengthFt > 0) {
      pipes.push({
        top: depth / totalMd,
        bottom: (depth + c.lengthFt) / totalMd,
        width: ratio(c.odIn),
      });
    }
    depth += c.lengthFt;
  }

  const depths = sorted.map((h) => h.bottomMd).filter((md) => md > 0);
  if (bitMd > 0) depths.push(bitMd);
  // Walk from TD up so the deepest label always survives.
  const marks: WellSchematic["marks"] = [];
  for (const md of depths.sort((a, b) => b - a)) {
    const at = md / totalMd;
    const last = marks[marks.length - 1];
    if (!last || last.at - at >= MIN_MARK_GAP) marks.push({ at, md });
  }
  marks.reverse();

  return { totalMd, holes: holeBands, pipes, bit: bitMd / totalMd, marks };
}

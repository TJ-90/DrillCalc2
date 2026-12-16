import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { fmt } from "@/lib/format";
import { wellSchematic } from "@/lib/schematic";
import type { HoleSection, StringComponent } from "@/lib/well";
import { T, themed } from "@/theme";

/** Below this width the depth labels would crowd the drawing, so they are dropped. */
const LABEL_MIN_WIDTH = 170;
/** A well is far deeper than it is wide; a full-width drawing reads as a block. */
const DRAWING_MAX_WIDTH = 96;
const WALL = 3;
const FORMATION_REACH = 4;
const BIT_THICKNESS = 3;

const useStyles = themed((c) =>
  StyleSheet.create({
    wrap: { flexDirection: "row" },
    drawing: { flex: 1, maxWidth: DRAWING_MAX_WIDTH },
    labels: { flex: 1 },
    mark: { ...T.small, position: "absolute", left: 8, color: c.sub, fontVariant: ["tabular-nums"] },
    formation: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: -FORMATION_REACH,
      right: -FORMATION_REACH,
      backgroundColor: c.formation,
    },
    mud: { ...StyleSheet.absoluteFill, backgroundColor: c.well },
    casedWalls: {
      borderLeftWidth: WALL,
      borderRightWidth: WALL,
      borderColor: c.steel,
    },
    pipe: { position: "absolute", backgroundColor: c.steel, opacity: 0.6 },
    bit: { position: "absolute", height: BIT_THICKNESS, backgroundColor: c.accent },
  }),
);

const pct = (fraction: number) => `${fraction * 100}%` as const;
const centered = (width: number) => ({ left: pct((1 - width) / 2), width: pct(width) }) as const;

export function WellSchematic({
  string,
  holes,
  height,
}: {
  string: StringComponent[];
  holes: HoleSection[];
  height: number;
}) {
  const s = useStyles();
  const [width, setWidth] = useState(0);
  const w = wellSchematic(string, holes);
  if (w.totalMd === 0) return null;

  const lastPipe = w.pipes[w.pipes.length - 1];
  const showLabels = width >= LABEL_MIN_WIDTH;

  return (
    <View style={[s.wrap, { height }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={s.drawing}>
        {w.holes.map((h, i) => (
          <View
            key={`h${i}`}
            style={{
              position: "absolute",
              top: pct(h.top),
              height: pct(h.bottom - h.top),
              ...centered(h.width),
            }}
          >
            {!h.cased && <View style={s.formation} />}
            <View style={[s.mud, h.cased && s.casedWalls]} />
          </View>
        ))}
        {w.pipes.map((p, i) => (
          <View
            key={`p${i}`}
            style={[
              s.pipe,
              { top: pct(p.top), height: pct(p.bottom - p.top), ...centered(p.width) },
            ]}
          />
        ))}
        {lastPipe && (
          <View
            style={[s.bit, { top: pct(w.bit), marginTop: -BIT_THICKNESS, ...centered(lastPipe.width) }]}
          />
        )}
      </View>
      {showLabels && (
        <View style={s.labels}>
          {w.marks.map((m) => (
            <Text
              key={m.md}
              style={[
                s.mark,
                // Pulls the label up in proportion to depth so the first and last stay inside the box.
                { top: pct(m.at), transform: [{ translateY: -T.small.lineHeight * m.at }] },
              ]}
            >
              {fmt(m.md, 0)} ft
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

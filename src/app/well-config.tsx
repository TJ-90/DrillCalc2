import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  Btn,
  ErrorBox,
  FieldLabel,
  KeyStats,
  Note,
  NumField,
  ResultRow,
  Results,
  Row,
  Screen,
  SegButtons,
  Section,
  TextField,
  confirmAction,
  fmt,
  num,
} from "@/components/ui";
import { WellSchematic } from "@/components/well-schematic";
import {
  HoleSection,
  StringComponent,
  annulusSegments,
  annulusVolumeSplit,
  stringAirWeightLbs,
  stringBottomMd,
  stringCapacityBbl,
  stringDisplacementBbl,
} from "@/lib/well";
import { DEFAULT_WELL, HOLE_CATALOG, STRING_CATALOG, WellConfig, useWell } from "@/store/well";
import { T, themed } from "@/theme";

interface StringRow {
  name: string;
  od: string;
  id: string;
  ppf: string;
  len: string;
}
interface HoleRow {
  name: string;
  id: string;
  bottom: string;
  cased: boolean;
}

const toStringRows = (string: StringComponent[]): StringRow[] =>
  string.map((c) => ({
    name: c.name,
    od: String(c.odIn),
    id: String(c.idIn),
    ppf: String(c.weightPpf),
    len: String(c.lengthFt),
  }));

const toHoleRows = (holes: HoleSection[]): HoleRow[] =>
  holes.map((h) => ({
    name: h.name,
    id: String(h.idIn),
    bottom: String(h.bottomMd),
    cased: h.cased,
  }));

function parseRows(stringRows: StringRow[], holeRows: HoleRow[]): WellConfig | { error: string } {
  const string: StringComponent[] = [];
  for (const r of stringRows) {
    const od = num(r.od);
    const id = num(r.id);
    const ppf = num(r.ppf);
    const len = num(r.len);
    if (od === undefined || id === undefined || ppf === undefined || len === undefined) {
      return { error: `Fill all numbers for "${r.name || "unnamed component"}"` };
    }
    if (od <= 0 || id <= 0) return { error: `"${r.name}": OD and ID must be greater than zero` };
    if (ppf < 0 || len < 0) return { error: `"${r.name}": weight and length cannot be negative` };
    if (id >= od) return { error: `"${r.name}": ID must be smaller than OD` };
    string.push({ name: r.name || "component", odIn: od, idIn: id, weightPpf: ppf, lengthFt: len });
  }
  const holes: HoleSection[] = [];
  for (const r of holeRows) {
    const id = num(r.id);
    const bottom = num(r.bottom);
    if (id === undefined || bottom === undefined) {
      return { error: `Fill all numbers for "${r.name || "unnamed section"}"` };
    }
    if (id <= 0) return { error: `"${r.name}": hole size must be greater than zero` };
    if (bottom < 0) return { error: `"${r.name}": bottom MD cannot be negative` };
    holes.push({ name: r.name || "section", idIn: id, bottomMd: bottom, cased: r.cased });
  }
  return { string, holes };
}

const useStyles = themed((c) =>
  StyleSheet.create({
    itemCard: {
      backgroundColor: c.well,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.line,
      padding: 12,
      marginBottom: 12,
    },
    itemHead: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
    itemName: { flex: 1 },
    remove: {
      width: 44,
      height: 44,
      marginBottom: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    removeText: { fontSize: 28, lineHeight: 30, color: c.danger },
    chips: { marginBottom: 12 },
    chip: {
      minHeight: 36,
      paddingHorizontal: 14,
      marginRight: 8,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    chipText: { ...T.control, fontSize: 14, color: c.action },
  }),
);

export default function WellConfigScreen() {
  const { well, setWell, reset } = useWell();
  const s = useStyles();
  const [stringRows, setStringRows] = useState(() => toStringRows(well.string));
  const [holeRows, setHoleRows] = useState(() => toHoleRows(well.holes));

  const parsed = useMemo(() => parseRows(stringRows, holeRows), [stringRows, holeRows]);
  const valid = "error" in parsed ? undefined : parsed;

  const summary = useMemo(() => {
    if (!valid) return undefined;
    return {
      bitMd: stringBottomMd(valid.string),
      capacity: stringCapacityBbl(valid.string),
      displacement: stringDisplacementBbl(valid.string),
      airWeight: stringAirWeightLbs(valid.string),
      split: annulusVolumeSplit(annulusSegments(valid.string, valid.holes)),
    };
  }, [valid]);

  const commit = (nextString: StringRow[], nextHoles: HoleRow[]) => {
    setStringRows(nextString);
    setHoleRows(nextHoles);
    const next = parseRows(nextString, nextHoles);
    if (!("error" in next)) setWell(next);
  };

  const updateString = (i: number, patch: Partial<StringRow>) =>
    commit(
      stringRows.map((r, j) => (j === i ? { ...r, ...patch } : r)),
      holeRows,
    );
  const updateHole = (i: number, patch: Partial<HoleRow>) =>
    commit(
      stringRows,
      holeRows.map((r, j) => (j === i ? { ...r, ...patch } : r)),
    );

  // Removal autosaves, so a named row asks first; a blank row has nothing to lose.
  const confirmRemove = (name: string, remove: () => void) =>
    name.trim() === ""
      ? remove()
      : confirmAction(`Remove ${name}?`, "The well is saved as soon as you remove it.", "Remove", remove);

  const shown = valid ?? well;

  return (
    <Screen>
      <Note text="Components are ordered from surface down. Volumes computed here feed the kill sheet and hydraulics calculators." />

      <Section title="Well schematic">
        <WellSchematic string={shown.string} holes={shown.holes} height={220} />
      </Section>

      <Section title="Drill string (surface → bit)">
        {stringRows.map((r, i) => (
          <View key={i} style={s.itemCard}>
            <View style={s.itemHead}>
              <View style={s.itemName}>
                <TextField label="Name" value={r.name} onChangeText={(t) => updateString(i, { name: t })} />
              </View>
              <Pressable
                style={s.remove}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${r.name || "component"}`}
                onPress={() =>
                  confirmRemove(r.name, () =>
                    commit(
                      stringRows.filter((_, j) => j !== i),
                      holeRows,
                    ),
                  )
                }
              >
                <Text style={s.removeText}>×</Text>
              </Pressable>
            </View>
            <Row>
              <NumField label="OD" suffix="in" value={r.od} onChangeText={(t) => updateString(i, { od: t })} />
              <NumField label="ID" suffix="in" value={r.id} onChangeText={(t) => updateString(i, { id: t })} />
            </Row>
            <Row>
              <NumField label="Weight" suffix="ppf" value={r.ppf} onChangeText={(t) => updateString(i, { ppf: t })} />
              <NumField label="Length" suffix="ft" value={r.len} onChangeText={(t) => updateString(i, { len: t })} />
            </Row>
          </View>
        ))}
        <FieldLabel>Quick add:</FieldLabel>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chips}>
          {STRING_CATALOG.map((c) => (
            <Pressable
              key={c.name}
              style={s.chip}
              accessibilityRole="button"
              onPress={() =>
                commit(
                  [
                    ...stringRows,
                    { name: c.name, od: String(c.odIn), id: String(c.idIn), ppf: String(c.weightPpf), len: "0" },
                  ],
                  holeRows,
                )
              }
            >
              <Text style={s.chipText}>{c.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <Btn
          kind="ghost"
          title="+ Add custom component"
          onPress={() =>
            commit([...stringRows, { name: "", od: "", id: "", ppf: "", len: "" }], holeRows)
          }
        />
      </Section>

      <Section title="Hole / casing sections (surface → TD)">
        {holeRows.map((r, i) => (
          <View key={i} style={s.itemCard}>
            <View style={s.itemHead}>
              <View style={s.itemName}>
                <TextField label="Name" value={r.name} onChangeText={(t) => updateHole(i, { name: t })} />
              </View>
              <Pressable
                style={s.remove}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${r.name || "section"}`}
                onPress={() =>
                  confirmRemove(r.name, () =>
                    commit(
                      stringRows,
                      holeRows.filter((_, j) => j !== i),
                    ),
                  )
                }
              >
                <Text style={s.removeText}>×</Text>
              </Pressable>
            </View>
            <Row>
              <NumField label="ID / hole size" suffix="in" value={r.id} onChangeText={(t) => updateHole(i, { id: t })} />
              <NumField label="Bottom MD" suffix="ft" value={r.bottom} onChangeText={(t) => updateHole(i, { bottom: t })} />
            </Row>
            <SegButtons
              options={[
                { label: "Cased", value: "cased" },
                { label: "Open hole", value: "open" },
              ]}
              value={r.cased ? "cased" : "open"}
              onChange={(v) => updateHole(i, { cased: v === "cased" })}
            />
          </View>
        ))}
        <FieldLabel>Quick add:</FieldLabel>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chips}>
          {HOLE_CATALOG.map((c) => (
            <Pressable
              key={c.name}
              style={s.chip}
              accessibilityRole="button"
              onPress={() =>
                commit(stringRows, [
                  ...holeRows,
                  { name: c.name, id: String(c.idIn), bottom: "0", cased: c.cased },
                ])
              }
            >
              <Text style={s.chipText}>{c.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <Btn
          kind="ghost"
          title="+ Add custom section"
          onPress={() => commit(stringRows, [...holeRows, { name: "", id: "", bottom: "", cased: false }])}
        />
      </Section>

      {"error" in parsed ? (
        <ErrorBox message={`Not saved. ${parsed.error}`} />
      ) : (
        <Note text="Saved. Kill sheet and hydraulics use this well." />
      )}

      {summary && (
        <>
          <KeyStats
            items={[
              { label: "Bit depth", value: fmt(summary.bitMd, 0), unit: "ft" },
              { label: "String volume", value: fmt(summary.capacity, 1), unit: "bbl" },
              {
                label: "Annulus volume",
                value: fmt(summary.split.openHoleBbl + summary.split.casedBbl, 1),
                unit: "bbl",
              },
            ]}
          />
          <Results title="Computed volumes">
            <ResultRow label="String displacement (steel)" value={fmt(summary.displacement, 1)} unit="bbl" />
            <ResultRow label="String weight in air" value={fmt(summary.airWeight / 1000, 1)} unit="klbs" />
            <ResultRow label="Annulus — open hole" value={fmt(summary.split.openHoleBbl, 1)} unit="bbl" />
            <ResultRow label="Annulus — cased hole" value={fmt(summary.split.casedBbl, 1)} unit="bbl" />
            {summary.split.noPipeBbl > 0.01 ? (
              <ResultRow label="Rathole / no-pipe volume" value={fmt(summary.split.noPipeBbl, 1)} unit="bbl" />
            ) : null}
          </Results>
        </>
      )}

      <Btn
        kind="danger"
        title="Reset to example well"
        onPress={() =>
          confirmAction(
            "Reset well?",
            "Drill string and hole sections go back to the example well.",
            "Reset",
            () => {
              reset();
              setStringRows(toStringRows(DEFAULT_WELL.string));
              setHoleRows(toHoleRows(DEFAULT_WELL.holes));
            },
          )
        }
      />
    </Screen>
  );
}

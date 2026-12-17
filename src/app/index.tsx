import { Href, useFocusEffect, useRouter } from "expo-router";
import { Fragment, useCallback, useMemo, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SegButtons, fmt } from "@/components/ui";
import { WellSchematic } from "@/components/well-schematic";
import {
  annulusSegments,
  annulusVolumeSplit,
  stringBottomMd,
  stringCapacityBbl,
} from "@/lib/well";
import { useWell } from "@/store/well";
import { RADIUS, T, ThemeMode, themed, useTheme } from "@/theme";

interface Item {
  href: Href;
  title: string;
  sub: string;
}

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Well control",
    items: [
      {
        href: "/killsheet",
        title: "Kill sheet",
        sub: "Kill mud weight, ICP and FCP, strokes, pressure schedule",
      },
    ],
  },
  {
    title: "Hydraulics",
    items: [
      { href: "/hydraulics", title: "Mud hydraulics", sub: "System losses, pump pressure, ECD" },
      {
        href: "/nozzles",
        title: "Bit nozzles and TFA",
        sub: "TFA, nozzle pressure drop by flow rate, HSI, impact force",
      },
    ],
  },
  {
    title: "Mud",
    items: [
      {
        href: "/mud-engineering",
        title: "Mud Engineering Calculator",
        sub: "Weight up, cut, mix, OWR, barite, water, oil, slug",
      },
    ],
  },
  {
    title: "Cementing",
    items: [
      {
        href: "/balanced-plug",
        title: "Balanced cement plug",
        sub: "Open hole, cased, across shoe, liner overlap",
      },
      {
        href: "/cement-conventional",
        title: "Casing cementation",
        sub: "Conventional two-plug job, volumes and displacement",
      },
      {
        href: "/cement-stabin",
        title: "Stab-in cementation",
        sub: "Inner-string job through drill pipe",
      },
    ],
  },
  {
    title: "Stuck pipe",
    items: [
      {
        href: "/jarring",
        title: "Jarring weights",
        sub: "Up and down jarring, cock up and down hookloads",
      },
    ],
  },
];

const MODES: { label: string; value: ThemeMode }[] = [
  { label: "Auto", value: "auto" },
  { label: "Day", value: "day" },
  { label: "Night", value: "night" },
];

const useStyles = themed((c) =>
  StyleSheet.create({
    column: { width: "100%", maxWidth: 640, alignSelf: "center", padding: 16 },
    tagline: { ...T.small, color: c.sub, marginBottom: 12 },
    card: {
      backgroundColor: c.surface,
      borderRadius: RADIUS.card,
      borderWidth: 1,
      borderColor: c.line,
      overflow: "hidden",
      marginBottom: 16,
    },
    wellBody: { padding: 16, gap: 12 },
    wellHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    wellTitle: { ...T.title, color: c.text },
    edit: { ...T.control, color: c.action },
    wellMain: { flexDirection: "row", gap: 16 },
    schematic: { width: 64 },
    wellFacts: { flex: 1, justifyContent: "space-between" },
    fact: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
    factLabel: { ...T.label, color: c.sub },
    factValue: { ...T.value, color: c.text, fontVariant: ["tabular-nums"] },
    factUnit: { ...T.small, color: c.sub },
    counts: { ...T.small, color: c.sub },
    groupTitle: { ...T.label, color: c.sub, marginTop: 8, marginBottom: 6 },
    row: {
      minHeight: 60,
      paddingVertical: 14,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line },
    rowPressed: { backgroundColor: c.well },
    rowText: { flex: 1 },
    rowTitle: { ...T.title, fontSize: 18, color: c.text },
    rowSub: { ...T.small, color: c.sub, marginTop: 2 },
    chevron: { fontSize: 22, color: c.faint },
    disclaimer: { ...T.small, color: c.sub, marginTop: 8 },
  }),
);

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Opens a screen at most once per visit to home. A second tap lands before
 * the pushed screen takes focus and would stack the same calculator twice,
 * each copy holding its own inputs.
 */
function useOpenOnce() {
  const router = useRouter();
  const opening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      opening.current = false;
    }, []),
  );
  return (href: Href) => {
    if (opening.current) return;
    opening.current = true;
    router.push(href);
  };
}

function ActiveWell({ onOpen }: { onOpen: () => void }) {
  const s = useStyles();
  const { well } = useWell();
  const facts = useMemo(() => {
    const split = annulusVolumeSplit(annulusSegments(well.string, well.holes));
    return [
      { label: "Bit depth", value: fmt(stringBottomMd(well.string), 0), unit: "ft" },
      { label: "String volume", value: fmt(stringCapacityBbl(well.string), 1), unit: "bbl" },
      { label: "Annulus volume", value: fmt(split.openHoleBbl + split.casedBbl, 1), unit: "bbl" },
    ];
  }, [well]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Active well, edit"
      onPress={onOpen}
      style={({ pressed }) => [s.card, pressed && s.rowPressed]}
    >
      <View style={s.wellBody}>
        <View style={s.wellHead}>
          <Text style={s.wellTitle}>Active well</Text>
          <Text style={s.edit}>Edit</Text>
        </View>
        <View style={s.wellMain}>
          <View style={s.schematic}>
            <WellSchematic string={well.string} holes={well.holes} height={132} />
          </View>
          <View style={s.wellFacts}>
            {facts.map((f) => (
              <View key={f.label} style={s.fact}>
                <Text style={s.factLabel}>{f.label}</Text>
                <Text style={s.factValue}>
                  {f.value}
                  <Text style={s.factUnit}> {f.unit}</Text>
                </Text>
              </View>
            ))}
          </View>
        </View>
        <Text style={s.counts}>
          {plural(well.string.length, "string component", "string components")},{" "}
          {plural(well.holes.length, "hole section", "hole sections")}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Home() {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const open = useOpenOnce();
  const { mode, setMode } = useTheme();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
      <View style={s.column}>
        <Text style={s.tagline}>API field units: ft, in, ppg, psi, bbl, gpm</Text>
        <ActiveWell onOpen={() => open("/well-config")} />
        {GROUPS.map((g) => (
          <Fragment key={g.title}>
            <Text style={s.groupTitle}>{g.title}</Text>
            <View style={s.card}>
              {g.items.map((it, i) => (
                <Pressable
                  key={it.title}
                  accessibilityRole="button"
                  onPress={() => open(it.href)}
                  style={({ pressed }) => [s.row, i > 0 && s.rowDivider, pressed && s.rowPressed]}
                >
                  <View style={s.rowText}>
                    <Text style={s.rowTitle}>{it.title}</Text>
                    <Text style={s.rowSub}>{it.sub}</Text>
                  </View>
                  <Text style={s.chevron}>›</Text>
                </Pressable>
              ))}
            </View>
          </Fragment>
        ))}
        <Text style={s.groupTitle}>Display</Text>
        <SegButtons options={MODES} value={mode} onChange={setMode} />
        <Text style={s.disclaimer}>
          Field estimates only. Always verify against your operator's approved kill sheet and
          cementing program before operational use.
        </Text>
      </View>
    </ScrollView>
  );
}

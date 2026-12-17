import React, { useMemo } from "react";
import {
  ErrorBox,
  Hint,
  KeyStats,
  Note,
  NumField,
  ResultRow,
  Results,
  Row,
  Screen,
  SegButtons,
  Section,
  Warnings,
  fmt,
  num,
} from "@/components/ui";
import { PlugCase, computeBalancedPlug } from "@/lib/cementplug";
import type { FormRules } from "@/lib/formstore";
import { useForm } from "@/store/forms";

const PLUG_CASE_OPTIONS: { label: string; value: PlugCase }[] = [
  { label: "Open hole", value: "open-hole" },
  { label: "Cased", value: "cased-hole" },
  { label: "Across shoe", value: "across-shoe" },
  { label: "Liner overlap", value: "liner-overlap" },
];

const DEFAULTS = {
  plugCase: "open-hole" as PlugCase,
  baseMd: "6000",
  length: "500",
  lowerId: "8.5",
  upperId: "8.681",
  crossover: "5800",
  stingerOd: "3.5",
  stingerId: "2.764",
  stingerLen: "",
  dpId: "",
  yieldFt3: "1.15",
  mixWater: "5.2",
  excessLower: "0",
  excessUpper: "0",
  spacer: "10",
  pumpOut: "",
};
const RULES: FormRules<typeof DEFAULTS> = {
  allowed: { plugCase: PLUG_CASE_OPTIONS.map((o) => o.value) },
};

const CASE_LABELS: Record<PlugCase, { lower: string; upper?: string; crossover?: string }> = {
  "open-hole": { lower: "Open hole diameter" },
  "cased-hole": { lower: "Casing ID" },
  "across-shoe": { lower: "Open hole diameter", upper: "Casing ID (above shoe)", crossover: "Casing shoe MD" },
  "liner-overlap": { lower: "Liner ID", upper: "Host casing ID", crossover: "Liner top MD" },
};

export default function BalancedPlugScreen() {
  const form = useForm("balanced-plug", DEFAULTS, RULES);
  const { v, set } = form;

  const labels = CASE_LABELS[v.plugCase];
  const twoZone = v.plugCase === "across-shoe" || v.plugCase === "liner-overlap";

  const result = useMemo(() => {
    const base = num(v.baseMd);
    const len = num(v.length);
    const lo = num(v.lowerId);
    const so = num(v.stingerOd);
    const si = num(v.stingerId);
    const y = num(v.yieldFt3);
    if (
      base === undefined || len === undefined || lo === undefined ||
      so === undefined || si === undefined || y === undefined ||
      base <= 0 || len <= 0 || y <= 0
    )
      return undefined;
    if (len > base) return { error: "Plug length cannot exceed the plug base depth" };
    try {
      return computeBalancedPlug({
        plugCase: v.plugCase,
        plugBaseMd: base,
        plugLengthFt: len,
        lowerIdIn: lo,
        upperIdIn: twoZone ? num(v.upperId) : undefined,
        crossoverMd: twoZone ? num(v.crossover) : undefined,
        stingerOdIn: so,
        stingerIdIn: si,
        stingerLengthFt: num(v.stingerLen),
        upperPipeIdIn: num(v.dpId),
        slurryYieldFt3Sk: y,
        mixWaterGalSk: num(v.mixWater),
        excessLowerPct: num(v.excessLower),
        excessUpperPct: num(v.excessUpper),
        spacerAheadBbl: num(v.spacer),
        pumpOutputBblStk: num(v.pumpOut),
      });
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [v, twoZone]);

  return (
    <Screen form={form}>
      <SegButtons
        options={PLUG_CASE_OPTIONS}
        value={v.plugCase}
        onChange={set("plugCase")}
      />
      <Note text="Balanced plug: sacks from the final plug length (pipe out); displacement leaves equal cement heights inside and outside the stinger." />

      <Section title="Plug geometry">
        <Row>
          <NumField label="Plug base MD" suffix="ft" value={v.baseMd} onChangeText={set("baseMd")} />
          <NumField label="Plug length" suffix="ft" value={v.length} onChangeText={set("length")} />
        </Row>
        <Row>
          <NumField label={labels.lower} suffix="in" value={v.lowerId} onChangeText={set("lowerId")} />
          {twoZone ? (
            <NumField label={labels.upper!} suffix="in" value={v.upperId} onChangeText={set("upperId")} />
          ) : (
            <NumField label="Excess (hole)" suffix="%" value={v.excessLower} onChangeText={set("excessLower")} />
          )}
        </Row>
        {twoZone && (
          <Row>
            <NumField label={labels.crossover!} suffix="ft" value={v.crossover} onChangeText={set("crossover")} />
            <NumField label="Excess (lower zone)" suffix="%" value={v.excessLower} onChangeText={set("excessLower")} />
          </Row>
        )}
        {twoZone && (
          <NumField label="Excess (upper zone)" suffix="%" value={v.excessUpper} onChangeText={set("excessUpper")} />
        )}
      </Section>

      <Section title="Stinger / work string">
        <Row>
          <NumField label="Stinger OD" suffix="in" value={v.stingerOd} onChangeText={set("stingerOd")} />
          <NumField label="Stinger ID" suffix="in" value={v.stingerId} onChangeText={set("stingerId")} />
        </Row>
        <Row>
          <NumField label="Stinger length (opt.)" suffix="ft" value={v.stingerLen} onChangeText={set("stingerLen")} />
          <NumField label="DP ID above stinger (opt.)" suffix="in" value={v.dpId} onChangeText={set("dpId")} />
        </Row>
      </Section>

      <Section title="Slurry & spacer">
        <Row>
          <NumField label="Slurry yield" suffix="ft³/sk" value={v.yieldFt3} onChangeText={set("yieldFt3")} />
          <NumField label="Mix water" suffix="gal/sk" value={v.mixWater} onChangeText={set("mixWater")} />
        </Row>
        <Row>
          <NumField label="Spacer ahead" suffix="bbl" value={v.spacer} onChangeText={set("spacer")} />
          <NumField label="Pump output (opt.)" suffix="bbl/stk" value={v.pumpOut} onChangeText={set("pumpOut")} />
        </Row>
      </Section>

      {result === undefined ? (
        <Hint text="Enter plug base, length, hole/casing ID, stinger OD/ID and slurry yield." />
      ) : "error" in result ? (
        <ErrorBox message={result.error!} />
      ) : (
        <>
          <Warnings items={result.warnings} />
          <KeyStats
            items={[
              { label: "Cement", value: fmt(result.sacks, 0), unit: "sx" },
              { label: "Displacement", value: fmt(result.displacementBbl, 1), unit: "bbl" },
              ...(result.displacementStrokes !== undefined
                ? [{ label: "Strokes", value: fmt(result.displacementStrokes, 0), unit: "stk" }]
                : []),
            ]}
          />
          <Results title="Slurry">
            {result.zones.map((z, i) => (
              <ResultRow
                key={i}
                label={`${z.name} — ${fmt(z.lengthFt, 0)} ft @ ${fmt(z.holeCapacityBblFt, 4)} bbl/ft${z.excessPct ? ` +${z.excessPct}%` : ""}`}
                value={fmt(z.volumeBbl, 1)}
                unit="bbl"
              />
            ))}
            <ResultRow label="Slurry volume" value={fmt(result.slurryVolumeBbl, 1)} unit="bbl" strong />
            {result.mixWaterGal !== undefined && (
              <ResultRow label="Mix water" value={`${fmt(result.mixWaterGal, 0)} gal (${fmt(result.mixWaterBbl, 1)} bbl)`} />
            )}
          </Results>
          <Results title="Placement">
            <ResultRow label="Wet plug length (pipe in hole)" value={fmt(result.wetPlugLengthFt, 0)} unit="ft" />
            <ResultRow label="TOC with pipe in hole" value={fmt(result.tocWithPipeMd, 0)} unit="ft MD" />
            <ResultRow label="TOC after pulling pipe" value={fmt(result.tocFinalMd, 0)} unit="ft MD" strong />
            <ResultRow label="Spacer behind (in pipe)" value={fmt(result.spacerBehindBbl, 1)} unit="bbl" strong />
          </Results>
          <Note text="Pull the stinger slowly to the calculated TOC before reversing/circulating out excess cement." />
        </>
      )}
    </Screen>
  );
}

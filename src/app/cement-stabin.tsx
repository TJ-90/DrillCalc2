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
  Section,
  Warnings,
  fmt,
  num,
} from "@/components/ui";
import { computeStabInCementation } from "@/lib/cementation";
import { useForm } from "@/store/forms";

const DEFAULTS = {
  casingOd: "13.375",
  casingId: "12.415",
  shoe: "2500",
  fc: "2460",
  holeId: "17.5",
  holeTd: "",
  prevId: "19.124",
  prevShoe: "500",
  toc: "0",
  dpId: "4.276",
  excess: "50",
  yieldFt3: "1.18",
  mixWater: "5.2",
  pumpOut: "0.119",
};

export default function StabInCementScreen() {
  const form = useForm("cement-stabin", DEFAULTS);
  const { v, set } = form;

  const result = useMemo(() => {
    const co = num(v.casingOd);
    const ci = num(v.casingId);
    const sh = num(v.shoe);
    const f = num(v.fc);
    const hi = num(v.holeId);
    const pi = num(v.prevId);
    const ps = num(v.prevShoe);
    const t = num(v.toc);
    const dp = num(v.dpId);
    const y = num(v.yieldFt3);
    if (
      co === undefined || ci === undefined || sh === undefined || f === undefined ||
      hi === undefined || pi === undefined || ps === undefined || t === undefined ||
      dp === undefined || y === undefined || sh <= 0 || y <= 0
    )
      return undefined;
    try {
      return computeStabInCementation({
        casingOdIn: co,
        casingIdIn: ci,
        shoeMd: sh,
        floatCollarMd: f,
        openHoleIdIn: hi,
        prevCasingIdIn: pi,
        prevShoeMd: ps,
        holeTdMd: num(v.holeTd),
        tocMd: t,
        dpIdIn: dp,
        excessOpenHolePct: num(v.excess),
        slurryYieldFt3Sk: y,
        mixWaterGalSk: num(v.mixWater),
        pumpOutputBblStk: num(v.pumpOut),
      });
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [v]);

  return (
    <Screen onReset={form.reset}>
      <Note text="Inner-string (stab-in) job: drill pipe is stabbed into the stab-in float collar and cement is pumped through the DP — typical for large surface/conductor casing. TOC = 0 means cement to surface." />

      <Section title="Casing being cemented">
        <Row>
          <NumField label="Casing OD" suffix="in" value={v.casingOd} onChangeText={set("casingOd")} />
          <NumField label="Casing ID" suffix="in" value={v.casingId} onChangeText={set("casingId")} />
        </Row>
        <Row>
          <NumField label="Shoe MD" suffix="ft" value={v.shoe} onChangeText={set("shoe")} />
          <NumField label="Stab-in collar MD" suffix="ft" value={v.fc} onChangeText={set("fc")} />
        </Row>
      </Section>

      <Section title="Hole & previous casing">
        <Row>
          <NumField label="Open hole size" suffix="in" value={v.holeId} onChangeText={set("holeId")} />
          <NumField label="Hole TD (opt.)" suffix="ft" value={v.holeTd} onChangeText={set("holeTd")} />
        </Row>
        <Row>
          <NumField label="Prev. casing/cond. ID" suffix="in" value={v.prevId} onChangeText={set("prevId")} />
          <NumField label="Prev. shoe MD" suffix="ft" value={v.prevShoe} onChangeText={set("prevShoe")} />
        </Row>
        <Row>
          <NumField label="Planned TOC" suffix="ft" value={v.toc} onChangeText={set("toc")} />
          <NumField label="OH excess" suffix="%" value={v.excess} onChangeText={set("excess")} />
        </Row>
      </Section>

      <Section title="Inner string & slurry">
        <NumField label="Drill pipe ID" suffix="in" value={v.dpId} onChangeText={set("dpId")} />
        <Row>
          <NumField label="Slurry yield" suffix="ft³/sk" value={v.yieldFt3} onChangeText={set("yieldFt3")} />
          <NumField label="Mix water" suffix="gal/sk" value={v.mixWater} onChangeText={set("mixWater")} />
        </Row>
        <NumField label="Pump output (opt.)" suffix="bbl/stk" value={v.pumpOut} onChangeText={set("pumpOut")} />
      </Section>

      {result === undefined ? (
        <Hint text="Enter casing, hole, drill pipe and slurry data." />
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
          <Results title="Slurry volume">
            {result.breakdown.map((b, i) => (
              <ResultRow
                key={i}
                label={`${b.name} — ${fmt(b.lengthFt, 0)} ft${b.excessPct ? ` +${b.excessPct}%` : ""}`}
                value={fmt(b.volumeBbl, 1)}
                unit="bbl"
              />
            ))}
            <ResultRow label="Total slurry" value={`${fmt(result.slurryVolumeBbl, 1)} bbl (${fmt(result.slurryVolumeFt3, 0)} ft³)`} strong />
            {result.mixWaterGal !== undefined && (
              <ResultRow label="Mix water" value={`${fmt(result.mixWaterGal, 0)} gal (${fmt(result.mixWaterBbl, 1)} bbl)`} />
            )}
          </Results>
          <Results title="Displacement">
            <ResultRow label="DP displacement to clear stab-in" value={fmt(result.displacementBbl, 1)} unit="bbl" />
            {result.displacementStrokes !== undefined && (
              <ResultRow label="Displacement strokes" value={fmt(result.displacementStrokes, 0)} unit="stk" />
            )}
          </Results>
        </>
      )}
    </Screen>
  );
}

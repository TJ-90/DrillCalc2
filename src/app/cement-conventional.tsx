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
import { computeConventionalCementation } from "@/lib/cementation";
import { useForm } from "@/store/forms";

const DEFAULTS = {
  casingOd: "9.625",
  casingId: "8.681",
  shoe: "5000",
  holeId: "12.25",
  holeTd: "",
  prevId: "12.415",
  prevShoe: "2500",
  toc: "2000",
  fc: "4920",
  excess: "20",
  yieldFt3: "1.15",
  mixWater: "5.2",
  slurryPpg: "15.8",
  mudPpg: "10",
  pumpOut: "0.119",
};

export default function ConventionalCementScreen() {
  const form = useForm("cement-conventional", DEFAULTS);
  const { v, set } = form;

  const result = useMemo(() => {
    const co = num(v.casingOd);
    const ci = num(v.casingId);
    const sh = num(v.shoe);
    const hi = num(v.holeId);
    const pi = num(v.prevId);
    const ps = num(v.prevShoe);
    const t = num(v.toc);
    const f = num(v.fc);
    const y = num(v.yieldFt3);
    if (
      co === undefined || ci === undefined || sh === undefined || hi === undefined ||
      pi === undefined || ps === undefined || t === undefined || f === undefined ||
      y === undefined || sh <= 0 || y <= 0
    )
      return undefined;
    if (ci >= co) return { error: "Casing ID must be smaller than casing OD" };
    if (hi <= co) return { error: "Open hole diameter must be larger than casing OD" };
    try {
      return computeConventionalCementation({
        casingOdIn: co,
        casingIdIn: ci,
        shoeMd: sh,
        openHoleIdIn: hi,
        prevCasingIdIn: pi,
        prevShoeMd: ps,
        holeTdMd: num(v.holeTd),
        tocMd: t,
        floatCollarMd: f,
        excessOpenHolePct: num(v.excess),
        slurryYieldFt3Sk: y,
        mixWaterGalSk: num(v.mixWater),
        slurryPpg: num(v.slurryPpg),
        mudPpg: num(v.mudPpg),
        pumpOutputBblStk: num(v.pumpOut),
      });
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [v]);

  return (
    <Screen onReset={form.reset}>
      <Note text="Single-stage job with bottom and top plugs. Slurry fills rathole, open-hole annulus (with excess), cased annulus up to TOC and the shoe track. Displacement bumps the top plug on the float collar." />

      <Section title="Casing being cemented">
        <Row>
          <NumField label="Casing OD" suffix="in" value={v.casingOd} onChangeText={set("casingOd")} />
          <NumField label="Casing ID" suffix="in" value={v.casingId} onChangeText={set("casingId")} />
        </Row>
        <Row>
          <NumField label="Shoe MD" suffix="ft" value={v.shoe} onChangeText={set("shoe")} />
          <NumField label="Float collar MD" suffix="ft" value={v.fc} onChangeText={set("fc")} />
        </Row>
      </Section>

      <Section title="Hole & previous casing">
        <Row>
          <NumField label="Open hole size" suffix="in" value={v.holeId} onChangeText={set("holeId")} />
          <NumField label="Hole TD (opt.)" suffix="ft" value={v.holeTd} onChangeText={set("holeTd")} />
        </Row>
        <Row>
          <NumField label="Prev. casing ID" suffix="in" value={v.prevId} onChangeText={set("prevId")} />
          <NumField label="Prev. shoe MD" suffix="ft" value={v.prevShoe} onChangeText={set("prevShoe")} />
        </Row>
        <Row>
          <NumField label="Planned TOC" suffix="ft" value={v.toc} onChangeText={set("toc")} />
          <NumField label="OH excess" suffix="%" value={v.excess} onChangeText={set("excess")} />
        </Row>
      </Section>

      <Section title="Slurry & displacement">
        <Row>
          <NumField label="Slurry yield" suffix="ft³/sk" value={v.yieldFt3} onChangeText={set("yieldFt3")} />
          <NumField label="Mix water" suffix="gal/sk" value={v.mixWater} onChangeText={set("mixWater")} />
        </Row>
        <Row>
          <NumField label="Slurry weight" suffix="ppg" value={v.slurryPpg} onChangeText={set("slurryPpg")} />
          <NumField label="Mud weight" suffix="ppg" value={v.mudPpg} onChangeText={set("mudPpg")} />
        </Row>
        <NumField label="Pump output (opt.)" suffix="bbl/stk" value={v.pumpOut} onChangeText={set("pumpOut")} />
      </Section>

      {result === undefined ? (
        <Hint text="Enter casing, hole and slurry data to compute the job." />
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
            <ResultRow label="Displacement to bump plug" value={fmt(result.displacementBbl, 1)} unit="bbl" />
            {result.displacementStrokes !== undefined && (
              <ResultRow label="Displacement strokes" value={fmt(result.displacementStrokes, 0)} unit="stk" />
            )}
            {result.liftPressurePsi !== undefined && (
              <ResultRow label="Differential (lift) pressure at bump" value={fmt(result.liftPressurePsi, 0)} unit="psi" />
            )}
          </Results>
          <Note text="Watch for the pressure spike at bump — do not exceed casing test pressure. Under-displace by the company-man's preference rather than over-displacing past the float collar." />
        </>
      )}
    </Screen>
  );
}

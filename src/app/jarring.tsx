import React, { useMemo } from "react";
import {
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
import { computeJarring } from "@/lib/jarring";
import type { FormRules } from "@/lib/formstore";
import { useForm } from "@/store/forms";

type WeightMode = "air" | "buoyed";
const WEIGHT_MODE_OPTIONS: { label: string; value: WeightMode }[] = [
  { label: "Air weight (apply buoyancy)", value: "air" },
  { label: "Buoyed weight (direct)", value: "buoyed" },
];

const DEFAULTS = {
  weightMode: "air" as WeightMode,
  mud: "10",
  weight: "",
  drag: "0",
  up: "",
  down: "",
  cockUp: "",
  cockDown: "",
  pofArea: "",
  diffP: "",
};
const RULES: FormRules<typeof DEFAULTS> = {
  allowed: { weightMode: WEIGHT_MODE_OPTIONS.map((o) => o.value) },
};

export default function JarringScreen() {
  const form = useForm("jarring", DEFAULTS, RULES);
  const { v, set } = form;

  const result = useMemo(() => {
    const mudN = num(v.mud);
    const w = num(v.weight);
    const upN = num(v.up);
    const downN = num(v.down);
    if (mudN === undefined || w === undefined || upN === undefined || downN === undefined)
      return undefined;
    if (mudN <= 0 || w <= 0) return undefined;
    return computeJarring({
      mudPpg: mudN,
      airWeightAboveJarLbs: v.weightMode === "air" ? w : undefined,
      buoyedWeightAboveJarLbs: v.weightMode === "buoyed" ? w : undefined,
      dragLbs: num(v.drag),
      upDetentLbs: upN,
      downDetentLbs: downN,
      cockUpLbs: num(v.cockUp),
      cockDownLbs: num(v.cockDown),
      pumpOpenAreaIn2: num(v.pofArea),
      diffPressurePsi: num(v.diffP),
    });
  }, [v]);

  return (
    <Screen form={form}>
      <Note text="Weight-indicator targets for firing and re-cocking a hydraulic drilling jar. Pump-open force extends the jar: it helps up-jarring and opposes down-jarring." />

      <Section title="String above the jar">
        <SegButtons
          options={WEIGHT_MODE_OPTIONS}
          value={v.weightMode}
          onChange={set("weightMode")}
        />
        <Row>
          <NumField
            label={v.weightMode === "air" ? "Air weight above jar" : "Buoyed weight above jar"}
            suffix="lbs"
            value={v.weight}
            onChangeText={set("weight")}
          />
          <NumField label="Mud weight" suffix="ppg" value={v.mud} onChangeText={set("mud")} />
        </Row>
        <NumField label="Friction / drag" suffix="lbs" value={v.drag} onChangeText={set("drag")} />
      </Section>

      <Section title="Jar settings">
        <Row>
          <NumField label="Up detent (trip) load" suffix="lbs" value={v.up} onChangeText={set("up")} />
          <NumField label="Down detent (trip) load" suffix="lbs" value={v.down} onChangeText={set("down")} />
        </Row>
        <Row>
          <NumField label="Cock-up load (opt.)" suffix="lbs" value={v.cockUp} onChangeText={set("cockUp")} />
          <NumField label="Cock-down load (opt.)" suffix="lbs" value={v.cockDown} onChangeText={set("cockDown")} />
        </Row>
        <Row>
          <NumField label="Pump-open area" suffix="in²" value={v.pofArea} onChangeText={set("pofArea")} />
          <NumField label="Diff. pressure" suffix="psi" value={v.diffP} onChangeText={set("diffP")} />
        </Row>
      </Section>

      {result ? (
        <>
          <Warnings items={result.warnings} />
          <KeyStats
            items={[
              { label: "Fire up at", value: fmt(result.fireUpHookloadLbs / 1000, 1), unit: "klbs" },
              { label: "Fire down at", value: fmt(result.fireDownHookloadLbs / 1000, 1), unit: "klbs" },
            ]}
          />
          <Results title="Weight-indicator targets">
            <ResultRow label="Buoyancy factor" value={fmt(result.buoyancyFactor, 4)} />
            <ResultRow label="Buoyed weight above jar" value={fmt(result.buoyedWeightAboveJarLbs / 1000, 1)} unit="klbs" />
            <ResultRow label="Pump-open force" value={fmt(result.pumpOpenForceLbs / 1000, 1)} unit="klbs" />
            <ResultRow label="Fire UP at" value={fmt(result.fireUpHookloadLbs / 1000, 1)} unit="klbs" />
            <ResultRow label="  (overpull above buoyed weight)" value={fmt(result.fireUpOverpullLbs / 1000, 1)} unit="klbs" />
            <ResultRow label="Fire DOWN at" value={fmt(result.fireDownHookloadLbs / 1000, 1)} unit="klbs" />
            <ResultRow label="  (set-down below buoyed weight)" value={fmt(result.fireDownSetDownLbs / 1000, 1)} unit="klbs" />
            <ResultRow label="Cock UP at (after down hit)" value={fmt(result.cockUpHookloadLbs / 1000, 1)} unit="klbs" strong />
            <ResultRow label="Cock DOWN at (after up hit)" value={fmt(result.cockDownHookloadLbs / 1000, 1)} unit="klbs" strong />
          </Results>
          <Note text="Cock loads default to the detent loads when not entered. Always check your jar vendor's operating manual for the actual detent and reset values." />
        </>
      ) : (
        <Hint text="Enter weight above jar, mud weight and both detent loads." />
      )}
    </Screen>
  );
}

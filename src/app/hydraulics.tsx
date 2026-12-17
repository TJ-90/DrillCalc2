import React, { useMemo } from "react";
import {
  DataTable,
  FieldLabel,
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
  TextField,
  Warnings,
  fmt,
  num,
} from "@/components/ui";
import { computeHydraulics } from "@/lib/hydraulics";
import type { FormRules } from "@/lib/formstore";
import { useForm } from "@/store/forms";
import { useWell } from "@/store/well";

type SurfCase = "none" | "1" | "2" | "3" | "4";
const SURF_CASE_OPTIONS: { label: string; value: SurfCase }[] = [
  { label: "None", value: "none" },
  { label: "1", value: "1" },
  { label: "2", value: "2" },
  { label: "3", value: "3" },
  { label: "4", value: "4" },
];

const DEFAULTS = {
  mud: "10",
  pv: "20",
  yp: "15",
  gpm: "350",
  nozzles: "12, 12, 12",
  surfCase: "3" as SurfCase,
  tvd: "",
};
const RULES: FormRules<typeof DEFAULTS> = {
  allowed: { surfCase: SURF_CASE_OPTIONS.map((o) => o.value) },
};

function parseList(s: string): number[] | undefined {
  const parts = s.split(/[,\s]+/).map((x) => x.trim()).filter((x) => x !== "");
  if (parts.length === 0) return undefined;
  const nums = parts.map((p) => Number(p));
  return nums.every((n) => isFinite(n) && n > 0) ? nums : undefined;
}

export default function HydraulicsScreen() {
  const { well } = useWell();
  const form = useForm("hydraulics", DEFAULTS, RULES);
  const { v, set } = form;

  const result = useMemo(() => {
    const mudN = num(v.mud);
    const pvN = num(v.pv);
    const ypN = num(v.yp);
    const q = num(v.gpm);
    if (mudN === undefined || pvN === undefined || ypN === undefined || q === undefined) return undefined;
    if (mudN <= 0 || q <= 0) return undefined;
    try {
      return computeHydraulics({
        mudPpg: mudN,
        pvCp: pvN,
        ypLbf100ft2: ypN,
        gpm: q,
        string: well.string,
        holes: well.holes,
        nozzles32nds: parseList(v.nozzles),
        surfaceCase: v.surfCase === "none" ? undefined : (Number(v.surfCase) as 1 | 2 | 3 | 4),
        tvdFt: num(v.tvd),
      });
    } catch {
      return undefined;
    }
  }, [v, well]);

  return (
    <Screen form={form}>
      <Note text="Bingham-plastic system losses using the string and hole sections from Well Configuration. Pump pressure = surface + pipe + bit + annulus losses; ECD adds annular losses to mud weight." />

      <Section title="Mud & rate">
        <Row>
          <NumField label="Mud weight" suffix="ppg" value={v.mud} onChangeText={set("mud")} />
          <NumField label="Flow rate" suffix="gpm" value={v.gpm} onChangeText={set("gpm")} />
        </Row>
        <Row>
          <NumField label="PV" suffix="cP" value={v.pv} onChangeText={set("pv")} />
          <NumField label="YP" suffix="lb/100ft²" value={v.yp} onChangeText={set("yp")} />
        </Row>
        <TextField label="Bit nozzles (32nds)" value={v.nozzles} onChangeText={set("nozzles")} placeholder="12, 12, 12" />
        <FieldLabel>Surface equipment case</FieldLabel>
        <SegButtons
          options={SURF_CASE_OPTIONS}
          value={v.surfCase}
          onChange={set("surfCase")}
        />
        <NumField label="TVD for ECD (opt., defaults to bit MD)" suffix="ft" value={v.tvd} onChangeText={set("tvd")} />
      </Section>

      {result ? (
        <>
          <Warnings items={result.warnings} />
          <KeyStats
            items={[
              { label: "Pump pressure", value: fmt(result.totalPsi, 0), unit: "psi" },
              ...(result.ecdPpg !== undefined
                ? [{ label: "ECD at TD", value: fmt(result.ecdPpg, 2), unit: "ppg" }]
                : []),
              ...(result.bottomsUpMin !== undefined
                ? [{ label: "Bottoms-up", value: fmt(result.bottomsUpMin, 0), unit: "min" }]
                : []),
            ]}
          />
          <Results title="Expected pump pressure">
            <ResultRow label="Surface equipment" value={fmt(result.surfacePsi, 0)} unit="psi" />
            <ResultRow label="Drill string (inside)" value={fmt(result.pipePsi, 0)} unit="psi" />
            <ResultRow label="Bit (TFA jets)" value={fmt(result.bitPsi, 0)} unit="psi" />
            <ResultRow label="Annulus" value={fmt(result.annulusPsi, 0)} unit="psi" />
            {result.tfaIn2 !== undefined && <ResultRow label="TFA" value={fmt(result.tfaIn2, 4)} unit="in²" />}
          </Results>

          <Results title="Section detail">
            <DataTable
              columns={[
                { title: "Section", flex: 2.2 },
                { title: "v (ft/s)" },
                { title: "Regime" },
                { title: "ΔP (psi)", align: "right", tone: "key" },
              ]}
              rows={result.sections.map((sec) => [
                sec.name,
                sec.velocityFtS !== undefined ? fmt(sec.velocityFtS, 1) : "—",
                sec.regime ?? "—",
                fmt(sec.dPsi, 0),
              ])}
            />
          </Results>
          <Note text="Annular flow should normally stay laminar (below critical velocity) to limit hole erosion; pipe flow is typically turbulent. Adjust string/hole in Well Configuration." />
        </>
      ) : (
        <Hint text="Enter mud weight, PV, YP and flow rate. The string and hole come from Well Configuration." />
      )}
    </Screen>
  );
}

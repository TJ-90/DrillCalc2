import React, { useMemo } from "react";
import {
  DataTable,
  Hint,
  KeyStats,
  Note,
  NumField,
  Results,
  Row,
  Screen,
  Section,
  TextField,
  fmt,
  num,
} from "@/components/ui";
import { bitHydraulicsTable, totalFlowAreaIn2 } from "@/lib/nozzles";
import { useForm } from "@/store/forms";

const DEFAULTS = {
  nozzles: "12, 12, 12",
  mud: "10",
  bitDia: "8.5",
  cd: "0.95",
  pumpP: "",
  gpms: "150, 200, 250, 300, 350, 400, 450, 500",
};

function parseList(s: string): number[] | undefined {
  const parts = s
    .split(/[,\s]+/)
    .map((x) => x.trim())
    .filter((x) => x !== "");
  if (parts.length === 0) return undefined;
  const nums = parts.map((p) => Number(p));
  return nums.every((n) => isFinite(n) && n > 0) ? nums : undefined;
}

export default function NozzlesScreen() {
  const form = useForm("nozzles", DEFAULTS);
  const { v, set } = form;

  const data = useMemo(() => {
    const nz = parseList(v.nozzles);
    const qs = parseList(v.gpms);
    const mudN = num(v.mud);
    const cdN = num(v.cd);
    if (!nz || !qs || mudN === undefined || mudN <= 0) return undefined;
    const tfa = totalFlowAreaIn2(nz);
    const rows = bitHydraulicsTable(
      {
        nozzles32nds: nz,
        mudPpg: mudN,
        bitDiameterIn: num(v.bitDia),
        cd: cdN && cdN > 0 ? cdN : undefined,
        pumpPressurePsi: num(v.pumpP),
      },
      qs,
    );
    return { tfa, rows };
  }, [v]);

  return (
    <Screen onReset={form.reset}>
      <Note text="Nozzle sizes in 32nds of an inch (e.g. 12, 12, 13). ΔP = MW·Q² / (12031·Cd²·TFA²) with Cd = 0.95 by default." />
      <Section title="Bit & mud">
        <TextField label="Nozzles (32nds, comma separated)" value={v.nozzles} onChangeText={set("nozzles")} placeholder="12, 12, 12" />
        <Row>
          <NumField label="Mud weight" suffix="ppg" value={v.mud} onChangeText={set("mud")} />
          <NumField label="Bit diameter" suffix="in" value={v.bitDia} onChangeText={set("bitDia")} />
        </Row>
        <Row>
          <NumField label="Discharge coeff. Cd" value={v.cd} onChangeText={set("cd")} />
          <NumField label="Pump pressure (opt.)" suffix="psi" value={v.pumpP} onChangeText={set("pumpP")} />
        </Row>
        <TextField label="Flow rates (gpm, comma separated)" value={v.gpms} onChangeText={set("gpms")} />
      </Section>

      {data ? (
        <>
          <KeyStats items={[{ label: "TFA", value: fmt(data.tfa, 4), unit: "in²" }]} />
          <Results title="Hydraulics vs flow rate">
            <DataTable
              columns={[
                { title: "gpm", flex: 0.8, tone: "lead" },
                { title: "ΔP bit (psi)", tone: "key" },
                { title: "Vn (ft/s)" },
                { title: "HHP" },
                { title: "HSI", flex: 0.8 },
                { title: "IF (lbf)" },
              ]}
              rows={data.rows.map((r) => [
                String(r.gpm),
                fmt(r.pressureDropPsi, 0),
                fmt(r.nozzleVelocityFtS, 0),
                fmt(r.hydraulicHp, 0),
                r.hsi !== undefined ? fmt(r.hsi, 2) : "—",
                fmt(r.impactForceLbs, 0),
              ])}
            />
          </Results>
          <Note text="Rules of thumb: HSI 2.5–5 for good bottom-hole cleaning; bit ΔP ≈ 50–65% of pump pressure for max impact force / hydraulic horsepower." />
        </>
      ) : (
        <Hint text="Enter nozzle sizes, mud weight and at least one flow rate." />
      )}
    </Screen>
  );
}

import React, { useMemo } from "react";
import { View } from "react-native";
import {
  DataTable,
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
import { computeKillSheet } from "@/lib/killsheet";
import { annulusSegments, annulusVolumeSplit, stringBottomMd, stringCapacityBbl } from "@/lib/well";
import type { FormRules } from "@/lib/formstore";
import { useForm } from "@/store/forms";
import { useWell } from "@/store/well";

type Mode = "vertical" | "directional";
type VolSource = "config" | "manual";
const MODE_OPTIONS: { label: string; value: Mode }[] = [
  { label: "Vertical well", value: "vertical" },
  { label: "Directional well", value: "directional" },
];
const VOL_SOURCE_OPTIONS: { label: string; value: VolSource }[] = [
  { label: "From well config", value: "config" },
  { label: "Manual", value: "manual" },
];

const DEFAULTS = {
  mode: "vertical" as Mode,
  volSource: "config" as VolSource,
  tvd: "10000",
  md: "",
  shoeTvd: "5000",
  shoeMd: "",
  mud: "9.6",
  sidpp: "",
  sicp: "",
  pitGain: "",
  scr: "",
  spm: "30",
  pumpOut: "0.119",
  lot: "",
  mStr: "",
  mOh: "",
  mCased: "",
};
const RULES: FormRules<typeof DEFAULTS> = {
  // Shut-in readings are retaken for every kick; a stale one would size the kill wrongly.
  volatile: ["sidpp", "sicp", "pitGain", "scr"],
  allowed: {
    mode: MODE_OPTIONS.map((o) => o.value),
    volSource: VOL_SOURCE_OPTIONS.map((o) => o.value),
  },
};

export default function KillSheetScreen() {
  const { well } = useWell();
  const form = useForm("killsheet", DEFAULTS, RULES);
  const { v, set } = form;

  const cfg = useMemo(() => {
    const segs = annulusSegments(well.string, well.holes);
    const split = annulusVolumeSplit(segs);
    const pipeSegs = segs.filter((x) => x.pipeOdIn > 0);
    return {
      stringVol: stringCapacityBbl(well.string),
      ohVol: split.openHoleBbl,
      casedVol: split.casedBbl,
      bitMd: stringBottomMd(well.string),
      bhaAnnCap: pipeSegs.length > 0 ? pipeSegs[pipeSegs.length - 1].capacityBblFt : undefined,
    };
  }, [well]);

  const directional = v.mode === "directional";

  const result = useMemo(() => {
    const tvdN = num(v.tvd);
    const mudN = num(v.mud);
    const sidppN = num(v.sidpp);
    const sicpN = num(v.sicp);
    const scrN = num(v.scr);
    const outN = num(v.pumpOut);
    const shoeTvdN = num(v.shoeTvd);
    const sv = v.volSource === "config" ? cfg.stringVol : num(v.mStr);
    const ov = v.volSource === "config" ? cfg.ohVol : num(v.mOh);
    const cv = v.volSource === "config" ? cfg.casedVol : num(v.mCased);
    if (
      tvdN === undefined || mudN === undefined || sidppN === undefined || sicpN === undefined ||
      scrN === undefined || outN === undefined || shoeTvdN === undefined ||
      sv === undefined || ov === undefined || cv === undefined
    ) {
      return undefined;
    }
    if (tvdN <= 0 || outN <= 0 || mudN <= 0) return undefined;
    try {
      return computeKillSheet({
        directional,
        tvdFt: tvdN,
        mdFt: directional ? num(v.md) : undefined,
        shoeTvdFt: shoeTvdN,
        shoeMdFt: directional ? num(v.shoeMd) : undefined,
        currentMudPpg: mudN,
        sidppPsi: sidppN,
        sicpPsi: sicpN,
        pitGainBbl: num(v.pitGain),
        scrPsi: scrN,
        scrSpm: num(v.spm),
        pumpOutputBblStk: outN,
        lotEmwPpg: num(v.lot),
        drillStringVolumeBbl: sv,
        annulusOpenHoleBbl: ov,
        annulusCasedBbl: cv,
        bhaAnnularCapacityBblFt: cfg.bhaAnnCap,
      });
    } catch {
      return undefined;
    }
  }, [directional, v, cfg]);

  const hasTime = result?.schedule[0]?.timeMin !== undefined;

  return (
    <Screen form={form}>
      <SegButtons
        options={MODE_OPTIONS}
        value={v.mode}
        onChange={set("mode")}
      />
      {!directional && <Note text="Vertical well: MD = TVD, so measured depths are hidden." />}
      {directional && (
        <Note text="Directional well: pressures use TVD, volumes/strokes use MD lengths. Enter both." />
      )}
      <Note text="SIDPP, SICP, pit gain and SCR pressure are not saved when the app closes. Enter them for each kick." />

      <Section title="Well & shut-in data">
        <Row>
          <NumField label="Hole TVD" suffix="ft" value={v.tvd} onChangeText={set("tvd")} />
          {directional ? <NumField label="Hole MD" suffix="ft" value={v.md} onChangeText={set("md")} /> : <View style={{ flex: 1 }} />}
        </Row>
        <Row>
          <NumField label="Shoe TVD" suffix="ft" value={v.shoeTvd} onChangeText={set("shoeTvd")} />
          {directional ? <NumField label="Shoe MD" suffix="ft" value={v.shoeMd} onChangeText={set("shoeMd")} /> : <View style={{ flex: 1 }} />}
        </Row>
        <Row>
          <NumField label="Current mud" suffix="ppg" value={v.mud} onChangeText={set("mud")} />
          <NumField label="LOT / FIT EMW" suffix="ppg" value={v.lot} onChangeText={set("lot")} />
        </Row>
        <Row>
          <NumField label="SIDPP" suffix="psi" value={v.sidpp} onChangeText={set("sidpp")} />
          <NumField label="SICP" suffix="psi" value={v.sicp} onChangeText={set("sicp")} />
        </Row>
        <NumField label="Pit gain" suffix="bbl" value={v.pitGain} onChangeText={set("pitGain")} />
      </Section>

      <Section title="Pump & kill rate">
        <Row>
          <NumField label="SCR pressure" suffix="psi" value={v.scr} onChangeText={set("scr")} />
          <NumField label="Kill rate" suffix="spm" value={v.spm} onChangeText={set("spm")} />
        </Row>
        <NumField label="Pump output" suffix="bbl/stk" value={v.pumpOut} onChangeText={set("pumpOut")} />
      </Section>

      <Section title="Volumes">
        <SegButtons
          options={VOL_SOURCE_OPTIONS}
          value={v.volSource}
          onChange={set("volSource")}
        />
        {v.volSource === "config" ? (
          <View>
            <ResultRow label="Drill string volume" value={fmt(cfg.stringVol, 1)} unit="bbl" />
            <ResultRow label="Annulus — open hole" value={fmt(cfg.ohVol, 1)} unit="bbl" />
            <ResultRow label="Annulus — cased" value={fmt(cfg.casedVol, 1)} unit="bbl" />
            <ResultRow label="Bit MD (well config)" value={fmt(cfg.bitMd, 0)} unit="ft" />
          </View>
        ) : (
          <View>
            <NumField label="Drill string volume" suffix="bbl" value={v.mStr} onChangeText={set("mStr")} />
            <Row>
              <NumField label="Annulus open hole" suffix="bbl" value={v.mOh} onChangeText={set("mOh")} />
              <NumField label="Annulus cased" suffix="bbl" value={v.mCased} onChangeText={set("mCased")} />
            </Row>
          </View>
        )}
      </Section>

      {result ? (
        <>
          <Warnings items={result.warnings} />
          <KeyStats
            items={[
              { label: "Kill mud weight", value: fmt(result.killMudPpg, 1), unit: "ppg" },
              { label: "ICP", value: fmt(result.initialCirculatingPressurePsi, 0), unit: "psi" },
              { label: "FCP", value: fmt(result.finalCirculatingPressurePsi, 0), unit: "psi" },
            ]}
          />
          <Results title="Kill data">
            <ResultRow label="Kill mud weight (exact)" value={fmt(result.killMudExactPpg, 2)} unit="ppg" />
            {result.maaspInitialPsi !== undefined && (
              <ResultRow label="MAASP (current mud)" value={fmt(result.maaspInitialPsi, 0)} unit="psi" />
            )}
            {result.maaspKillMudPsi !== undefined && (
              <ResultRow label="MAASP (kill mud)" value={fmt(result.maaspKillMudPsi, 0)} unit="psi" />
            )}
            <ResultRow
              label="Kill mud hydrostatic gain at TD"
              value={fmt(result.killMudHydrostaticGainPsi, 0)}
              unit="psi"
            />
          </Results>

          <Results title="Strokes & times">
            <ResultRow label="Surface → bit" value={fmt(result.surfaceToBitStrokes, 0)} unit="stk" strong />
            <ResultRow label="Bit → shoe" value={fmt(result.bitToShoeStrokes, 0)} unit="stk" />
            <ResultRow label="Shoe → surface" value={fmt(result.shoeToSurfaceStrokes, 0)} unit="stk" />
            <ResultRow label="Bit → surface" value={fmt(result.bitToSurfaceStrokes, 0)} unit="stk" />
            <ResultRow label="Total circulation" value={fmt(result.totalStrokes, 0)} unit="stk" strong />
            {result.surfaceToBitMin !== undefined && (
              <ResultRow label="Surface → bit time" value={fmt(result.surfaceToBitMin, 0)} unit="min" />
            )}
            {result.totalMin !== undefined && (
              <ResultRow label="Total time" value={fmt(result.totalMin, 0)} unit="min" />
            )}
          </Results>

          {result.influxHeightFt !== undefined && (
            <Results title="Influx estimate">
              <ResultRow label="Influx height" value={fmt(result.influxHeightFt, 0)} unit="ft" />
              <ResultRow label="Influx gradient" value={fmt(result.influxGradientPsiFt, 3)} unit="psi/ft" />
              <ResultRow label="Likely influx" value={result.influxType ?? "—"} strong />
            </Results>
          )}

          <Results title="Drill pipe pressure schedule (ICP → FCP)">
            <DataTable
              columns={[
                { title: "Strokes" },
                { title: "bbl" },
                ...(hasTime ? [{ title: "min" }] : []),
                { title: "DP press (psi)", align: "right" as const, tone: "key" as const },
              ]}
              rows={result.schedule.map((r) => [
                String(r.strokes),
                fmt(r.volumeBbl, 0),
                ...(hasTime ? [fmt(r.timeMin, 1)] : []),
                fmt(r.pressurePsi, 0),
              ])}
            />
          </Results>
        </>
      ) : (
        <Hint text="Enter TVD, mud weight, SIDPP, SICP, SCR pressure, pump output and volumes to compute the kill sheet." />
      )}
    </Screen>
  );
}

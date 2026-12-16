/**
 * Day and night themes. Day is for sun on the rig floor, night for the
 * doghouse. The scheme follows the system unless the user picks one.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useMemo, useState } from "react";
import { Appearance, useColorScheme } from "react-native";

export type Scheme = "day" | "night";
export type ThemeMode = "auto" | Scheme;

export interface Palette {
  bg: string;
  surface: string;
  /** Recessed fill: inputs, segmented tracks, mud in the schematic */
  well: string;
  line: string;
  text: string;
  sub: string;
  faint: string;
  /** Hi-vis yellow. A fill, never text on `surface` (unreadable in day) */
  accent: string;
  onAccent: string;
  /** Tappable text and focus rings */
  action: string;
  /** Highlighter treatment for the numbers a driller reads first */
  keyBg: string;
  keyText: string;
  keyLabel: string;
  danger: string;
  dangerBg: string;
  dangerLine: string;
  warn: string;
  warnBg: string;
  warnLine: string;
  steel: string;
  formation: string;
}

export const PALETTES: Record<Scheme, Palette> = {
  night: {
    bg: "#101A23",
    surface: "#182531",
    well: "#0B1319",
    line: "#2C3B49",
    text: "#EDF2F6",
    sub: "#9AA9B8",
    faint: "#55636F",
    accent: "#FFC629",
    onAccent: "#1A1400",
    action: "#FFC629",
    keyBg: "#2B2710",
    keyText: "#FFD34D",
    keyLabel: "#C9B56A",
    danger: "#FF7A6B",
    dangerBg: "#2C1513",
    dangerLine: "#6E2A24",
    warn: "#FFCF7A",
    warnBg: "#2B2010",
    warnLine: "#6B4E17",
    steel: "#B9C4CF",
    formation: "#3A3226",
  },
  day: {
    bg: "#E9EDF1",
    surface: "#FFFFFF",
    well: "#F3F6F8",
    line: "#C5CED7",
    text: "#0D1B28",
    sub: "#4F5E6C",
    faint: "#8D99A5",
    accent: "#FFC629",
    onAccent: "#1A1400",
    action: "#0B5CAD",
    keyBg: "#FFE066",
    keyText: "#0D1B28",
    keyLabel: "#5C4A00",
    danger: "#B3261E",
    dangerBg: "#FCE9E7",
    dangerLine: "#E8A39D",
    warn: "#6B4200",
    warnBg: "#FFF3D6",
    warnLine: "#E6BF6A",
    steel: "#3D4B58",
    formation: "#D9CDB8",
  },
};

/** Font family names as registered by `useFonts` in the root layout. */
export const F = {
  medium: "BarlowSemiCondensed_500Medium",
  semibold: "BarlowSemiCondensed_600SemiBold",
  bold: "BarlowSemiCondensed_700Bold",
} as const;

/**
 * Type roles. Barlow carries titles, numbers and controls; labels and prose
 * stay on the system face. Never add `fontWeight` to a Barlow role: Android
 * swaps a weighted custom family for the system font.
 */
export const T = {
  stat: { fontFamily: F.bold, fontSize: 30, lineHeight: 34 },
  title: { fontFamily: F.semibold, fontSize: 19, lineHeight: 24 },
  value: { fontFamily: F.semibold, fontSize: 19 },
  control: { fontFamily: F.semibold, fontSize: 16 },
  body: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 13, lineHeight: 17 },
  small: { fontSize: 12, lineHeight: 16 },
} as const;

export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const RADIUS = { input: 6, tile: 8, card: 12 } as const;

const MODE_KEY = "drillcalc.theme.v1";
let storedMode: ThemeMode = "auto";

function syncNativeScheme(mode: ThemeMode) {
  if (typeof Appearance.setColorScheme !== "function") return;
  Appearance.setColorScheme(mode === "auto" ? "unspecified" : mode === "day" ? "light" : "dark");
}

/** Read the saved mode. Call once at startup, before `ThemeProvider` mounts. */
export async function loadThemeMode(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(MODE_KEY);
    if (raw === "auto" || raw === "day" || raw === "night") storedMode = raw;
  } catch {}
  syncNativeScheme(storedMode);
}

interface ThemeValue {
  scheme: Scheme;
  c: Palette;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const Ctx = createContext<ThemeValue>({
  scheme: "night",
  c: PALETTES.night,
  mode: "auto",
  setMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(storedMode);
  const scheme: Scheme = mode !== "auto" ? mode : system === "light" ? "day" : "night";

  const value = useMemo<ThemeValue>(
    () => ({
      scheme,
      c: PALETTES[scheme],
      mode,
      setMode: (next) => {
        storedMode = next;
        setModeState(next);
        syncNativeScheme(next);
        AsyncStorage.setItem(MODE_KEY, next).catch(() => {});
      },
    }),
    [scheme, mode],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme(): ThemeValue {
  return useContext(Ctx);
}

/**
 * Build a styles hook from a palette. Each scheme's styles are created once.
 *
 *   const useStyles = themed((c) => StyleSheet.create({ box: { backgroundColor: c.surface } }));
 */
export function themed<S>(factory: (c: Palette) => S): () => S {
  const cache: Partial<Record<Scheme, S>> = {};
  return () => {
    const { scheme } = useTheme();
    return (cache[scheme] ??= factory(PALETTES[scheme]));
  };
}

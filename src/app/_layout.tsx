import {
  BarlowSemiCondensed_500Medium,
  BarlowSemiCondensed_600SemiBold,
  BarlowSemiCondensed_700Bold,
} from "@expo-google-fonts/barlow-semi-condensed";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useFonts } from "expo-font";
import { loadForms } from "@/store/forms";
import { useWell, WellProvider } from "@/store/well";
import { F, loadThemeMode, ThemeProvider, useTheme } from "@/theme";

SplashScreen.preventAutoHideAsync();

function Nav() {
  const { c, scheme } = useTheme();
  const { loaded } = useWell();
  useEffect(() => {
    if (loaded) SplashScreen.hide();
  }, [loaded]);
  // Keep the splash up until the saved well is read, or home flashes the example well.
  if (!loaded) return null;
  return (
    <>
      <StatusBar style={scheme === "night" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.text,
          headerTitleStyle: { fontFamily: F.semibold, fontSize: 20 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: "DrillCalc" }} />
        <Stack.Screen name="well-config" options={{ title: "Well Configuration" }} />
        <Stack.Screen name="killsheet" options={{ title: "Kill Sheet" }} />
        <Stack.Screen name="nozzles" options={{ title: "Bit Nozzles / TFA" }} />
        <Stack.Screen name="mud-engineering" options={{ title: "Mud Engineering Calculator" }} />
        <Stack.Screen name="jarring" options={{ title: "Jarring Weights" }} />
        <Stack.Screen name="balanced-plug" options={{ title: "Balanced Cement Plug" }} />
        <Stack.Screen name="cement-conventional" options={{ title: "Casing Cementation" }} />
        <Stack.Screen name="cement-stabin" options={{ title: "Stab-in Cementation" }} />
        <Stack.Screen name="hydraulics" options={{ title: "Mud Hydraulics" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    [F.medium]: BarlowSemiCondensed_500Medium,
    [F.semibold]: BarlowSemiCondensed_600SemiBold,
    [F.bold]: BarlowSemiCondensed_700Bold,
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([loadForms(), loadThemeMode()]).then(() => setReady(true));
  }, []);

  if (!((fontsLoaded || fontError) && ready)) return null;

  return (
    <ThemeProvider>
      <WellProvider>
        <Nav />
      </WellProvider>
    </ThemeProvider>
  );
}

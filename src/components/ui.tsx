import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { F, RADIUS, T, themed, useTheme } from "@/theme";

export { fmt, num } from "@/lib/format";

const useStyles = themed((c) =>
  StyleSheet.create({
    scroll: { padding: 16 },
    column: { width: "100%", maxWidth: 640, alignSelf: "center" },
    resetText: { ...T.control, color: c.action },
    section: {
      backgroundColor: c.surface,
      borderRadius: RADIUS.card,
      borderWidth: 1,
      borderColor: c.line,
      padding: 16,
      marginBottom: 16,
    },
    sectionTitle: { ...T.title, color: c.text, marginBottom: 12 },
    sectionSub: { ...T.small, color: c.sub, marginTop: -8, marginBottom: 12 },
    row: { flexDirection: "row", gap: 12 },
    half: { flex: 1 },
    field: { flex: 1, marginBottom: 12, justifyContent: "flex-end" },
    fieldLabel: { ...T.label, color: c.sub, marginBottom: 6 },
    inputBox: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.well,
      borderWidth: 1.5,
      borderColor: c.line,
      borderRadius: RADIUS.input,
      minHeight: 48,
      paddingHorizontal: 12,
    },
    inputBoxFocused: { borderColor: c.action },
    input: {
      ...T.value,
      flex: 1,
      // A web <input> has an intrinsic width; without this it pushes the suffix out of the box.
      minWidth: 0,
      color: c.text,
      fontVariant: ["tabular-nums"],
      paddingVertical: 8,
    },
    suffix: { ...T.label, color: c.sub, marginLeft: 8 },
    segTrack: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 3,
      padding: 3,
      marginBottom: 12,
      backgroundColor: c.well,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 8,
    },
    segBtn: {
      flexGrow: 1,
      minHeight: 40,
      paddingHorizontal: 10,
      borderRadius: RADIUS.input,
      alignItems: "center",
      justifyContent: "center",
    },
    segBtnActive: { backgroundColor: c.accent },
    segText: { ...T.control, fontSize: 15, color: c.sub },
    segTextActive: { color: c.onAccent },
    btn: {
      minHeight: 48,
      borderRadius: 8,
      paddingHorizontal: 16,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    btnPrimary: { backgroundColor: c.accent },
    btnGhost: { borderWidth: 1.5, borderColor: c.line },
    btnDanger: { borderWidth: 1.5, borderColor: c.dangerLine },
    btnText: { ...T.control },
    pressed: { opacity: 0.7 },
    keyRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
    keyTile: {
      flex: 1,
      backgroundColor: c.keyBg,
      borderRadius: RADIUS.tile,
      padding: 12,
    },
    keyLabel: { ...T.small, color: c.keyLabel, marginBottom: 2 },
    keyValue: { ...T.stat, color: c.keyText, fontVariant: ["tabular-nums"] },
    keyUnit: { ...T.label, color: c.keyLabel },
    results: {
      backgroundColor: c.surface,
      borderRadius: RADIUS.card,
      borderWidth: 1,
      borderColor: c.line,
      padding: 16,
      marginBottom: 16,
    },
    resultsHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
    resultsMark: { width: 8, height: 8, backgroundColor: c.accent },
    resultsTitle: { ...T.title, color: c.text, flex: 1 },
    resultRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.line,
    },
    resultLabel: { ...T.body, color: c.sub, flex: 1, paddingRight: 8 },
    resultLabelStrong: { color: c.text },
    resultValue: { ...T.value, fontSize: 17, color: c.text, fontVariant: ["tabular-nums"] },
    resultValueStrong: { fontSize: 20, color: c.keyText },
    resultUnit: { ...T.small, color: c.sub },
    tableHead: {
      flexDirection: "row",
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: c.line,
    },
    tableHeadCell: { ...T.small, fontWeight: "600", color: c.sub },
    tableRow: {
      flexDirection: "row",
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.line,
    },
    tableCell: { ...T.body, fontSize: 13, color: c.text, fontVariant: ["tabular-nums"] },
    tableKey: { fontFamily: F.bold, fontSize: 15, color: c.keyText },
    tableLead: { fontFamily: F.semibold, fontSize: 15, color: c.action },
    right: { textAlign: "right" },
    warnBox: {
      backgroundColor: c.warnBg,
      borderColor: c.warnLine,
      borderWidth: 1,
      borderRadius: RADIUS.card,
      padding: 12,
      marginBottom: 16,
      gap: 8,
    },
    warnItem: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
    warnBadge: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: c.warn,
      alignItems: "center",
      justifyContent: "center",
    },
    warnBang: { fontFamily: F.bold, fontSize: 13, lineHeight: 16, color: c.warnBg },
    warnText: { ...T.body, color: c.warn, flex: 1 },
    errBox: {
      backgroundColor: c.dangerBg,
      borderColor: c.dangerLine,
      borderWidth: 1,
      borderRadius: RADIUS.card,
      padding: 12,
      marginBottom: 16,
    },
    errText: { ...T.body, color: c.danger },
    hint: {
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line,
      borderRadius: RADIUS.card,
      padding: 14,
      marginBottom: 16,
    },
    hintText: { ...T.body, color: c.sub },
    note: { ...T.label, lineHeight: 19, color: c.sub, marginBottom: 12 },
  }),
);

export function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
): void {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: confirmLabel, style: "destructive", onPress: onConfirm },
  ]);
}

export function Screen({
  children,
  form,
}: {
  children: React.ReactNode;
  form?: { reset: () => void; keep: () => void; restoredAt?: number };
}) {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { c } = useTheme();
  const s = useStyles();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.bg }}
      // Android is edge-to-edge in SDK 56: the window no longer resizes for the keyboard.
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      {form ? (
        <Stack.Screen
          options={{
            headerRight: () => (
              <Pressable
                hitSlop={12}
                accessibilityRole="button"
                onPress={() =>
                  confirmAction(
                    "Reset inputs?",
                    "All values on this screen go back to their defaults.",
                    "Reset",
                    form.reset,
                  )
                }
              >
                <Text style={s.resetText}>Reset</Text>
              </Pressable>
            ),
          }}
        />
      ) : null}
      <ScrollView
        contentContainerStyle={[s.scroll, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.column}>
          {form?.restoredAt !== undefined ? (
            <View style={s.warnBox}>
              <Text style={s.warnText}>
                You last checked these values on{" "}
                {new Date(form.restoredAt).toLocaleString(undefined, {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                . Check each one before you use the results.
              </Text>
              <Row>
                <View style={s.half}>
                  <Btn title="Keep values" kind="ghost" onPress={form.keep} />
                </View>
                <View style={s.half}>
                  <Btn title="Reset" kind="danger" onPress={form.reset} />
                </View>
              </Row>
            </View>
          ) : null}
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const s = useStyles();
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={s.sectionSub}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}

/** Side-by-side fields */
export function Row({ children }: { children: React.ReactNode }) {
  return <View style={useStyles().row}>{children}</View>;
}

export function FieldLabel({ children }: { children: string }) {
  return <Text style={useStyles().fieldLabel}>{children}</Text>;
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  suffix,
  numeric,
}: FieldProps & { suffix?: string; numeric: boolean }) {
  const { c, scheme } = useTheme();
  const s = useStyles();
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.field}>
      <Text style={s.fieldLabel}>{label}</Text>
      <View style={[s.inputBox, focused && s.inputBoxFocused]}>
        <TextInput
          style={s.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.faint}
          keyboardAppearance={scheme === "night" ? "dark" : "light"}
          accessibilityLabel={label}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...(numeric
            ? {
                keyboardType: "decimal-pad" as const,
                inputMode: "decimal" as const,
                selectTextOnFocus: true,
                returnKeyType: "done" as const,
              }
            : {})}
        />
        {suffix ? <Text style={s.suffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export function NumField(p: FieldProps & { suffix?: string }) {
  return <Field {...p} placeholder={p.placeholder ?? "0"} numeric />;
}

export function TextField(p: FieldProps) {
  return <Field {...p} numeric={false} />;
}

export function SegButtons<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const s = useStyles();
  return (
    <View style={s.segTrack}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[s.segBtn, selected && s.segBtnActive]}
          >
            <Text style={[s.segText, selected && s.segTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Btn({
  title,
  onPress,
  kind = "primary",
}: {
  title: string;
  onPress: () => void;
  kind?: "primary" | "ghost" | "danger";
}) {
  const { c } = useTheme();
  const s = useStyles();
  const color = kind === "primary" ? c.onAccent : kind === "ghost" ? c.action : c.danger;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.btn,
        kind === "primary" && s.btnPrimary,
        kind === "ghost" && s.btnGhost,
        kind === "danger" && s.btnDanger,
        pressed && s.pressed,
      ]}
    >
      <Text style={[s.btnText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export interface Stat {
  label: string;
  value: string;
  unit?: string;
}

export function KeyStats({ items }: { items: Stat[] }) {
  const s = useStyles();
  return (
    <View style={s.keyRow}>
      {items.map((it) => (
        <View key={it.label} style={s.keyTile}>
          <Text style={s.keyLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {it.label}
          </Text>
          <Text style={s.keyValue} numberOfLines={1} adjustsFontSizeToFit>
            {it.value}
            {it.unit ? <Text style={s.keyUnit}> {it.unit}</Text> : null}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function Results({
  title = "Results",
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const s = useStyles();
  return (
    <View style={s.results}>
      <View style={s.resultsHead}>
        <View style={s.resultsMark} />
        <Text style={s.resultsTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export function ResultRow({
  label,
  value,
  unit,
  strong,
}: {
  label: string;
  value: string;
  unit?: string;
  strong?: boolean;
}) {
  const s = useStyles();
  return (
    <View style={s.resultRow}>
      <Text style={[s.resultLabel, strong && s.resultLabelStrong]}>{label}</Text>
      <Text style={[s.resultValue, strong && s.resultValueStrong]}>
        {value}
        {unit ? <Text style={s.resultUnit}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

export interface Column {
  title: string;
  flex?: number;
  align?: "left" | "right";
  tone?: "key" | "lead";
}

export function DataTable({ columns, rows }: { columns: Column[]; rows: string[][] }) {
  const s = useStyles();
  const cellStyle = (col: Column) => [
    { flex: col.flex ?? 1 },
    col.align === "right" && s.right,
  ];
  return (
    <View>
      <View style={s.tableHead}>
        {columns.map((col, i) => (
          <Text key={i} style={[s.tableHeadCell, ...cellStyle(col)]}>
            {col.title}
          </Text>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={s.tableRow}>
          {columns.map((col, i) => (
            <Text
              key={i}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[
                s.tableCell,
                col.tone === "key" && s.tableKey,
                col.tone === "lead" && s.tableLead,
                ...cellStyle(col),
              ]}
            >
              {row[i]}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

export function Warnings({ items }: { items: string[] }) {
  const s = useStyles();
  if (!items || items.length === 0) return null;
  return (
    <View style={s.warnBox}>
      {items.map((w, i) => (
        <View key={i} style={s.warnItem}>
          <View style={s.warnBadge}>
            <Text style={s.warnBang}>!</Text>
          </View>
          <Text style={s.warnText}>{w}</Text>
        </View>
      ))}
    </View>
  );
}

export function Note({ text }: { text: string }) {
  return <Text style={useStyles().note}>{text}</Text>;
}

/** Neutral "what to enter" empty state, not an error. */
export function Hint({ text }: { text: string }) {
  const s = useStyles();
  return (
    <View style={s.hint}>
      <Text style={s.hintText}>{text}</Text>
    </View>
  );
}

/** Real validation errors only. */
export function ErrorBox({ message }: { message: string }) {
  const s = useStyles();
  return (
    <View style={s.errBox}>
      <Text style={s.errText}>{message}</Text>
    </View>
  );
}

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";

import { Colors, Radius } from "@/constants/theme";
import type { RecipeNutrition } from "@/constants/mockData";

const SIZE = 132;
const STROKE = 13;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const GAP = 6;

const MACROS = [
  { key: "protein", label: "Protéines", color: Colors.terracotta, kcalPerG: 4 },
  { key: "carbs", label: "Glucides", color: Colors.miel, kcalPerG: 4 },
  { key: "fat", label: "Lipides", color: Colors.sauge, kcalPerG: 9 },
] as const;

function fmt(n: number, digits = 1): string {
  const p = 10 ** digits;
  return String(Math.round(n * p) / p).replace(".", ",");
}

function grams(n: number): string {
  return n >= 10 ? `${Math.round(n)} g` : `${fmt(n)} g`;
}

export function NutritionCard({ nutrition }: { nutrition: RecipeNutrition }) {
  const { perServing: v, matchedCount, totalCount, reliable } = nutrition;

  const coverage = (
    <Text style={styles.coverage}>
      {matchedCount} ingrédient{matchedCount > 1 ? "s" : ""} sur {totalCount} reconnu
      {matchedCount > 1 ? "s" : ""}
    </Text>
  );
  const source = (
    <Text style={styles.source}>
      Estimation d&apos;après la table Ciqual (Anses). À titre indicatif.
    </Text>
  );

  if (!reliable) {
    return (
      <View style={styles.card}>
        <Text style={styles.emptyTitle}>Données insuffisantes</Text>
        <Text style={styles.emptyBody}>
          Trop d&apos;ingrédients n&apos;ont pas pu être reconnus pour estimer les
          calories de façon fiable.
        </Text>
        <View style={styles.footer}>
          {coverage}
          {source}
        </View>
      </View>
    );
  }

  const energies = MACROS.map((m) => v[m.key] * m.kcalPerG);
  const totalEnergy = energies.reduce((a, b) => a + b, 0) || 1;
  const shares = energies.map((e) => e / totalEnergy);
  const visible = shares.filter((s) => s > 0.01).length;

  let start = 0;
  const arcs = MACROS.map((m, i) => {
    const share = shares[i];
    const gap = visible > 1 ? GAP : 0;
    const len = Math.max(0, share * C - gap);
    const arc = { color: m.color, len, offset: -start * C };
    start += share;
    return arc;
  });

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={`${v.kcal} kilocalories par portion. Protéines ${grams(v.protein)}, glucides ${grams(v.carbs)}, lipides ${grams(v.fat)}.`}
    >
      <View style={styles.top}>
        <View style={styles.ringWrap}>
          <Svg width={SIZE} height={SIZE}>
            <G rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}>
              <Circle
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                stroke={Colors.creme}
                strokeWidth={STROKE}
                fill="none"
              />
              {arcs.map((a, i) =>
                a.len > 0 ? (
                  <Circle
                    key={i}
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={R}
                    stroke={a.color}
                    strokeWidth={STROKE}
                    strokeDasharray={`${a.len} ${C}`}
                    strokeDashoffset={a.offset}
                    fill="none"
                  />
                ) : null,
              )}
            </G>
          </Svg>
          <View style={styles.ringCenter} pointerEvents="none">
            <Text style={styles.kcal}>{v.kcal}</Text>
            <Text style={styles.kcalUnit}>kcal</Text>
          </View>
        </View>

        <View style={styles.legend}>
          {MACROS.map((m, i) => (
            <View key={m.key} style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: m.color }]} />
              <View style={styles.legendText}>
                <Text style={styles.legendLabel}>{m.label}</Text>
                <Text style={styles.legendValue}>
                  {grams(v[m.key])}
                  <Text style={styles.legendPct}>  {Math.round(shares[i] * 100)} %</Text>
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.tiles}>
        <Tile label="Sucres" value={grams(v.sugars)} />
        <Tile label="Fibres" value={grams(v.fiber)} />
        <Tile label="Sel" value={`${fmt(v.salt)} g`} />
      </View>

      <View style={styles.footer}>
        {coverage}
        {source}
      </View>
    </View>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.cremeDeep,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.rule,
    padding: 20,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 22,
  },
  ringWrap: {
    width: SIZE,
    height: SIZE,
  },
  ringCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  kcal: {
    fontFamily: "Fraunces_500Medium",
    fontSize: 30,
    color: Colors.encre,
    lineHeight: 34,
  },
  kcalUnit: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.cacao,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  legend: {
    flex: 1,
    gap: 14,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 4,
  },
  legendText: {
    flex: 1,
  },
  legendLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.cacao,
  },
  legendValue: {
    fontFamily: "Fraunces_500Medium",
    fontSize: 17,
    color: Colors.encre,
    marginTop: 1,
  },
  legendPct: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    color: Colors.cacao,
  },
  tiles: {
    flexDirection: "row",
    gap: 8,
    marginTop: 20,
  },
  tile: {
    flex: 1,
    backgroundColor: Colors.creme,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  tileLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    color: Colors.cacao,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  tileValue: {
    fontFamily: "Fraunces_500Medium",
    fontSize: 16,
    color: Colors.encre,
    marginTop: 3,
  },
  footer: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.rule,
    gap: 4,
  },
  coverage: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: Colors.sauge,
  },
  source: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: Colors.cacao,
    lineHeight: 15,
  },
  emptyTitle: {
    fontFamily: "Fraunces_500Medium",
    fontSize: 18,
    color: Colors.encre,
  },
  emptyBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    color: Colors.cacao,
    lineHeight: 20,
    marginTop: 6,
  },
});

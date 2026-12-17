import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { ChevronDown, ChevronUp, HeartPulse } from 'lucide-react-native';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/dashboardTheme';

const RING_SIZE = 112;
const STROKE = 12;
const RING_R = (RING_SIZE - STROKE) / 2;
const RING_C = 2 * Math.PI * RING_R;

/**
 * Financial Health Score (0-100) card with circular SVG progress indicator,
 * measurable breakdown, improvement tips, and clear non-credit-score disclaimer.
 */
export default function FinancialHealthCard({ health }) {
  const [expanded, setExpanded] = useState(false);

  const score = health?.score || 0;
  const progressLength = (Math.max(0, Math.min(score, 100)) / 100) * RING_C;
  const scoreColor =
    score >= 70 ? COLORS.primary : score >= 45 ? COLORS.warning : COLORS.expense;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE}>
            <G rotation="-90" origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}>
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_R}
                fill="transparent"
                stroke={COLORS.surfaceMuted}
                strokeWidth={STROKE}
              />
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_R}
                fill="transparent"
                stroke={health?.hasData ? scoreColor : COLORS.borderStrong}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeDasharray={`${progressLength} ${RING_C}`}
              />
            </G>
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={styles.scoreNum}>{score}</Text>
            <Text style={styles.scoreMax}>/ 100</Text>
          </View>
        </View>

        <View style={styles.summaryCol}>
          <View style={styles.titleRow}>
            <HeartPulse size={16} color={COLORS.primary} strokeWidth={2.2} />
            <Text style={styles.title}>Financial Health Score</Text>
          </View>
          <View style={styles.gradePill}>
            <Text style={styles.gradeText}>{health?.grade || 'No Data'}</Text>
          </View>
          <Text style={styles.explanation}>{health?.explanation}</Text>
        </View>
      </View>

      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.expandToggle}>
        <Text style={styles.expandText}>
          {expanded ? 'Hide score breakdown' : 'View score breakdown & tips'}
        </Text>
        {expanded ? (
          <ChevronUp size={16} color={COLORS.primary} strokeWidth={2.2} />
        ) : (
          <ChevronDown size={16} color={COLORS.primary} strokeWidth={2.2} />
        )}
      </Pressable>

      {expanded && (
        <View style={styles.detailsWrap}>
          {health?.breakdown?.length > 0 && (
            <View style={styles.breakdownList}>
              {health.breakdown.map((item) => {
                const pct = item.max > 0 ? Math.round((item.score / item.max) * 100) : 0;
                return (
                  <View key={item.label} style={styles.factorRow}>
                    <View style={styles.factorHeader}>
                      <Text style={styles.factorLabel}>{item.label}</Text>
                      <Text style={styles.factorScore}>
                        {item.score}/{item.max}
                      </Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${pct}%` }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {health?.improvements?.length > 0 && (
            <View style={styles.tipsBox}>
              <Text style={styles.tipsTitle}>How to Improve</Text>
              {health.improvements.map((tip, idx) => (
                <Text key={idx} style={styles.tipItem}>
                  • {tip}
                </Text>
              ))}
            </View>
          )}

          <Text style={styles.disclaimer}>{health?.disclaimer}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  scoreNum: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scoreMax: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  summaryCol: {
    flex: 1,
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  gradePill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  gradeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  explanation: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  expandToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: SPACING.xs,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  expandText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  detailsWrap: {
    gap: SPACING.md,
  },
  breakdownList: {
    gap: SPACING.sm,
  },
  factorRow: {
    gap: 4,
  },
  factorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  factorLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  factorScore: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  track: {
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primary,
  },
  tipsBox: {
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primarySoft,
    gap: 4,
  },
  tipsTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginBottom: 2,
  },
  tipItem: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  disclaimer: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontStyle: 'italic',
    lineHeight: 16,
  },
});

import { radius, spacing, typography } from '@cgb/ui-tokens';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { Bone, Skeleton } from '../../shared/ui/Skeleton';
import { tourRef, type TourNode } from '../tour/tourStore';
import { DISPLAY_FONT_MULTIPLIER, useResponsive } from '../../shared/useResponsive';
import { GoalRing } from './GoalRing';

interface StatPillProps {
  steps: string;
  stepsLabel: string;
  /** null while it loads. */
  rank: string | null;
  rankLabel: string;
  onRankPress: () => void;
  onStepsPress: () => void;
  onRingPress: () => void;
  progress: number;
  reached: boolean;
  percent: string;
  percentCaption: string;
  ringLabel: string;
}

/** White pill under the hero: steps on one side, ranking on the other, goal ring in the middle. */
export function StatPill(props: StatPillProps) {
  const { colors, scheme } = useTheme();
  const { s } = useResponsive();
  const circle = s(132);
  const shadow = scheme === 'dark' ? undefined : '0 10px 30px rgba(94, 14, 38, 0.12)';

  return (
    <View style={[styles.wrap, { height: circle }]}>
      <View
        style={[
          styles.pill,
          {
            height: s(108),
            backgroundColor: colors.surface,
            boxShadow: shadow,
            borderColor: colors.border,
            borderWidth: scheme === 'dark' ? StyleSheet.hairlineWidth : 0,
          },
        ]}
      >
        <Stat
          icon="footprints"
          value={props.steps}
          label={props.stepsLabel}
          onPress={props.onStepsPress}
        />
        <View style={{ width: circle }} />
        <Stat
          icon="trophy"
          value={props.rank}
          label={props.rankLabel}
          onPress={props.onRankPress}
          targetRef={tourRef('home.rank')}
        />
      </View>

      <PressableScale
        ref={tourRef('home.ring')}
        onPress={props.onRingPress}
        accessibilityRole="button"
        accessibilityLabel={props.ringLabel}
        style={[
          styles.circle,
          { width: circle, height: circle, backgroundColor: colors.surface, boxShadow: shadow },
        ]}
      >
        <GoalRing
          size={circle - s(18)}
          stroke={s(10)}
          progress={props.progress}
          reached={props.reached}
          accessibilityLabel={props.ringLabel}
        >
          <Text
            style={[
              styles.percent,
              { color: colors.textPrimary, fontSize: s(24), lineHeight: s(28) },
            ]}
            maxFontSizeMultiplier={DISPLAY_FONT_MULTIPLIER}
          >
            {props.percent}
          </Text>
          <Text
            style={[styles.percentCaption, { color: colors.textSecondary }]}
            maxFontSizeMultiplier={DISPLAY_FONT_MULTIPLIER}
          >
            {props.percentCaption}
          </Text>
        </GoalRing>
      </PressableScale>
    </View>
  );
}

function Stat({
  icon,
  value,
  label,
  onPress,
  targetRef,
}: {
  icon: IconName;
  value: string | null;
  label: string;
  onPress?: () => void;
  targetRef?: (node: TourNode | null) => void;
}) {
  const { colors, scheme } = useTheme();
  const content = (
    <>
      <View
        style={[
          styles.iconBubble,
          { backgroundColor: scheme === 'dark' ? colors.surfaceMuted : colors.primaryMuted },
        ]}
      >
        <Icon name={icon} color={colors.primary} size={18} />
      </View>
      {value === null ? (
        <Skeleton style={styles.valueBone}>
          <Bone w={44} h={20} r={6} />
        </Skeleton>
      ) : (
        <Text
          style={[styles.value, { color: colors.textPrimary }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={DISPLAY_FONT_MULTIPLIER}
        >
          {value}
        </Text>
      )}
      <Text
        style={[styles.label, { color: colors.primary }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={DISPLAY_FONT_MULTIPLIER}
      >
        {label}
      </Text>
    </>
  );

  return onPress ? (
    <PressableScale
      ref={targetRef}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value === null ? label : `${label}: ${value}`}
      style={styles.stat}
    >
      {content}
    </PressableScale>
  ) : (
    <View
      style={styles.stat}
      accessible
      accessibilityLabel={value === null ? label : `${label}: ${value}`}
    >
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: spacing.lg, justifyContent: 'center' },
  pill: {
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  circle: {
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  iconBubble: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
  },
  valueBone: { height: 26, justifyContent: 'center' },
  value: {
    fontSize: 20,
    fontWeight: typography.weight.bold,
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  percent: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
  },
  percentCaption: { fontSize: 11, fontWeight: typography.weight.medium },
});

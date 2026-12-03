import { radius, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { ProgressRing } from '../../../shared/ui/ProgressRing';
import { useReduceMotion } from '../../../shared/useReduceMotion';
import { MIN_PASSWORD_LENGTH, type PasswordCheck } from '../data/password';

const STRENGTH_KEYS = ['', 'weak', 'fair', 'good', 'strong'] as const;

/** Strength bar plus three rule tiles that fill in as the password improves. */
export function PasswordChecklist({ check, length }: { check: PasswordCheck; length: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const tone = [colors.border, colors.danger, '#B26A00', colors.success, colors.success][
    check.score
  ];
  const strengthKey = STRENGTH_KEYS[check.score];

  return (
    <View style={styles.wrap}>
      <View style={styles.strengthRow}>
        <View style={styles.segments}>
          {[1, 2, 3, 4].map((n) => (
            <View
              key={n}
              style={[
                styles.segment,
                { backgroundColor: n <= check.score ? tone : colors.surfaceMuted },
              ]}
            />
          ))}
        </View>
        <Text style={[styles.strength, { color: tone }]} accessibilityLiveRegion="polite">
          {strengthKey ? t(`auth.password.strength.${strengthKey}`) : ' '}
        </Text>
      </View>
      <View style={styles.tiles}>
        <Rule
          icon="ruler"
          label={t('auth.password.rules.length', { count: MIN_PASSWORD_LENGTH })}
          ok={check.longEnough}
          share={check.lengthShare}
          sub={check.longEnough ? '' : `${length}/${MIN_PASSWORD_LENGTH}`}
        />
        <Rule
          icon="shield"
          label={t('auth.password.rules.common')}
          ok={check.notCommon}
          bad={check.common}
          share={check.notCommon ? 1 : 0}
          sub={check.common ? t('auth.password.tooCommon') : ''}
        />
        <Rule
          icon="copy"
          label={t('auth.password.rules.match')}
          ok={check.matches}
          bad={check.mismatch}
          share={check.matches ? 1 : 0}
          sub={check.mismatch ? t('auth.password.noMatch') : ''}
        />
      </View>
    </View>
  );
}

function Rule({
  icon,
  label,
  ok,
  bad,
  share,
  sub,
}: {
  icon: IconName;
  label: string;
  ok: boolean;
  bad?: boolean;
  share: number;
  sub: string;
}) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!ok || reduceMotion) return;
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 24, bounciness: 14 }).start();
  }, [ok, pop, reduceMotion]);

  const fg = ok ? colors.success : bad ? colors.danger : colors.textSecondary;
  const dark = scheme === 'dark';
  const tileBg = ok
    ? dark
      ? 'rgba(95,179,131,0.12)'
      : '#F1F8F3'
    : bad
      ? dark
        ? 'rgba(239,107,107,0.12)'
        : '#FFF6F5'
      : colors.background;

  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${ok ? t('auth.password.done') : t('auth.password.notYet')}`}
      style={[
        styles.tile,
        { backgroundColor: tileBg, borderColor: ok || bad ? fg : 'transparent' },
      ]}
    >
      <ProgressRing
        size={38}
        stroke={3}
        progress={bad ? 0 : share}
        track={colors.surfaceMuted}
        color={ok ? colors.success : colors.primary}
      >
        <Animated.View
          style={[
            styles.badge,
            {
              backgroundColor: ok ? colors.success : bad ? colors.danger : colors.surface,
              transform: [{ scale: pop }],
            },
          ]}
        >
          <Icon
            name={ok ? 'tick' : bad ? 'close' : icon}
            color={ok || bad ? '#FFFFFF' : colors.textSecondary}
            size={15}
            strokeWidth={ok ? 3.2 : 2.2}
          />
        </Animated.View>
      </ProgressRing>
      <Text
        style={[styles.ruleLabel, { color: ok ? colors.success : colors.textPrimary }]}
        numberOfLines={2}
      >
        {label}
      </Text>
      <Text style={[styles.ruleSub, { color: fg }]} numberOfLines={1}>
        {sub || ' '}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  segments: { flex: 1, flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: 3 },
  strength: { minWidth: 56, fontSize: 13, fontWeight: typography.weight.heavy, textAlign: 'right' },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: radius.md + 2,
    borderWidth: 1,
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleLabel: { fontSize: 12, fontWeight: typography.weight.bold, textAlign: 'center' },
  ruleSub: { fontSize: 11, fontWeight: typography.weight.bold },
});

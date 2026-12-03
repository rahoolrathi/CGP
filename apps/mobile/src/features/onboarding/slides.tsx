import { palette, radius, typography } from '@cgb/ui-tokens';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { CoinIcon } from '../../shared/ui/CoinIcon';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { ProgressRing } from '../../shared/ui/ProgressRing';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { MedalArt } from '../badges/ui/MedalArt';
import { useCountUp } from '../home/useCountUp';

/** Springs its children in each time `active` turns on. */
function Enter({
  active,
  delay = 0,
  children,
  from = 18,
}: {
  active: boolean;
  delay?: number;
  children: ReactNode;
  from?: number;
}) {
  const reduceMotion = useReduceMotion();
  const [v] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (!active) return;
    if (reduceMotion) {
      v.setValue(1);
      return;
    }
    v.setValue(0);
    Animated.spring(v, {
      toValue: 1,
      delay,
      useNativeDriver: true,
      damping: 14,
      stiffness: 160,
    }).start();
  }, [active, delay, v, reduceMotion]);
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
          { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

function GlassChip({
  icon,
  text,
  ink = palette.neutral0,
}: {
  icon: IconName;
  text: string;
  ink?: string;
}) {
  return (
    <View style={styles.glassChip}>
      <Icon name={icon} color={ink} size={15} strokeWidth={2.4} />
      <Text style={[styles.glassChipText, { color: ink }]}>{text}</Text>
    </View>
  );
}

export function StepsArt({ active }: { active: boolean }) {
  const { t, i18n } = useTranslation();
  const steps = useCountUp(active ? 7500 : 0, 1400);
  return (
    <View style={styles.center}>
      <Enter active={active}>
        <ProgressRing
          size={190}
          stroke={16}
          progress={steps / 10_000}
          track="rgba(255,255,255,0.14)"
          color={palette.gold300}
        >
          <Icon name="footprints" color={palette.gold300} size={26} />
          <Text style={styles.ringValue}>{steps.toLocaleString(i18n.language)}</Text>
          <Text style={styles.ringCaption}>{t('home.pill.steps')}</Text>
        </ProgressRing>
      </Enter>
      <Enter active={active} delay={250}>
        <View style={styles.chipRow}>
          <GlassChip icon="route" text={`5.4 ${t('home.units.km')}`} />
          <GlassChip icon="timer" text={`62 ${t('home.units.min')}`} />
          <GlassChip icon="flame" text={`310 ${t('home.units.kcal')}`} />
        </View>
      </Enter>
    </View>
  );
}

export function BadgesArt({ active }: { active: boolean }) {
  const reduceMotion = useReduceMotion();
  const [spin] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 30_000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin, reduceMotion]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={styles.center}>
      <Animated.View style={[styles.rays, { transform: [{ rotate }] }]}>
        {Array.from({ length: 12 }, (_, i) => (
          <View key={i} style={[styles.ray, { transform: [{ rotate: `${i * 15}deg` }] }]} />
        ))}
      </Animated.View>
      <View style={styles.medals}>
        <Enter active={active} delay={180}>
          <View style={{ transform: [{ rotate: '-14deg' }, { translateY: 26 }] }}>
            <MedalArt category="streaks" tier="silver" icon="flame" locked={false} size={84} />
          </View>
        </Enter>
        <Enter active={active}>
          <MedalArt category="steps" tier="gold" icon="crown" locked={false} size={132} />
        </Enter>
        <Enter active={active} delay={300}>
          <View style={{ transform: [{ rotate: '14deg' }, { translateY: 26 }] }}>
            <MedalArt category="kudos" tier="bronze" icon="heart" locked={false} size={84} />
          </View>
        </Enter>
      </View>
      <Enter active={active} delay={450}>
        <View style={styles.coinChip}>
          <CoinIcon size={20} />
          <Text style={styles.coinText}>+100</Text>
        </View>
      </Enter>
    </View>
  );
}

export function KudosArt({ active }: { active: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reactions: { icon: IconName; n: string; ink: string; bg: string }[] = [
    { icon: 'heart', n: '12', ink: palette.maroon500, bg: palette.maroon50 },
    { icon: 'clap', n: '8', ink: palette.neutral700, bg: palette.neutral50 },
    { icon: 'flame', n: '5', ink: '#B4500A', bg: '#FDEBD8' },
  ];
  return (
    <View style={styles.center}>
      <Enter active={active}>
        <View style={[styles.kudosCard, { backgroundColor: palette.neutral0 }]}>
          <View style={styles.kudosTop}>
            <Avatar initials="FK" bg={palette.maroon100} ink={palette.maroon700} />
            <Icon name="arrowRight" color={palette.neutral500} size={16} />
            <Avatar initials="AT" bg={palette.gold100} ink={palette.gold700} />
            <View style={{ flex: 1 }} />
            <View style={styles.kudosCoins}>
              <CoinIcon size={16} />
              <Text style={styles.kudosCoinText}>+10</Text>
            </View>
          </View>
          <Text style={styles.kudosText} numberOfLines={2}>
            {t('onboarding.kudosSample')}
          </Text>
          <View style={styles.reactions}>
            {reactions.map((r) => (
              <View key={r.icon} style={[styles.reaction, { backgroundColor: r.bg }]}>
                <Icon name={r.icon} color={r.ink} size={14} strokeWidth={2.4} />
                <Text style={[styles.reactionText, { color: r.ink }]}>{r.n}</Text>
              </View>
            ))}
          </View>
        </View>
      </Enter>
      <Enter active={active} delay={300}>
        <View style={styles.avatars}>
          {['HR', 'OH', 'MN', 'SA'].map((v, i) => (
            <View
              key={v}
              style={[styles.miniAvatar, { marginStart: i ? -10 : 0, borderColor: colors.surface }]}
            >
              <Text style={styles.miniAvatarText}>{v}</Text>
            </View>
          ))}
        </View>
      </Enter>
    </View>
  );
}

function Avatar({ initials, bg, ink }: { initials: string; bg: string; ink: string }) {
  return (
    <View style={[styles.avatar, { backgroundColor: bg }]}>
      <Text style={[styles.avatarText, { color: ink }]}>{initials}</Text>
    </View>
  );
}

export function CompeteArt({ active }: { active: boolean }) {
  const columns = [
    {
      name: 'HR',
      icon: 'users' as const,
      place: 2,
      avg: '9.1K',
      h: 120,
      bg: palette.neutral0,
      fg: palette.neutral700,
    },
    {
      name: 'Finance',
      icon: 'building' as const,
      place: 1,
      avg: '10.4K',
      h: 164,
      bg: palette.maroon500,
      fg: palette.gold300,
    },
    {
      name: 'IT',
      icon: 'phone' as const,
      place: 3,
      avg: '8.2K',
      h: 92,
      bg: '#E3B48A',
      fg: '#5E2F10',
    },
  ];
  return (
    <View style={[styles.center, { justifyContent: 'flex-end', paddingBottom: 0 }]}>
      <View style={styles.podium}>
        {columns.map((c, i) => (
          <Enter key={c.name} active={active} delay={[180, 0, 320][i]} from={40}>
            <View style={styles.podiumCol}>
              {c.place === 1 ? <Icon name="crown" color={palette.maroon700} size={26} /> : null}
              <View
                style={[
                  styles.podiumAvatar,
                  { borderColor: c.place === 1 ? palette.maroon500 : palette.neutral0 },
                ]}
              >
                <Icon name={c.icon} color={palette.maroon500} size={20} />
              </View>
              <Text style={styles.podiumName}>{c.name}</Text>
              <View style={[styles.podiumBar, { height: c.h, backgroundColor: c.bg }]}>
                <Text style={[styles.podiumPlace, { color: c.fg }]}>{c.place}</Text>
                <Text style={[styles.podiumAvg, { color: c.fg }]}>{c.avg}</Text>
              </View>
            </View>
          </Enter>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22, padding: 20 },
  ringValue: {
    color: palette.neutral0,
    fontSize: 32,
    fontWeight: typography.weight.heavy,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  ringCaption: {
    color: palette.neutral0,
    opacity: 0.75,
    fontSize: 13,
    fontWeight: typography.weight.semibold,
  },
  chipRow: { flexDirection: 'row', gap: 8 },
  glassChip: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  glassChipText: { fontSize: 13, fontWeight: typography.weight.heavy },
  rays: {
    position: 'absolute',
    width: 340,
    height: 340,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ray: {
    position: 'absolute',
    width: 26,
    height: 340,
    backgroundColor: 'rgba(241,213,138,0.06)',
    borderRadius: 13,
  },
  medals: { flexDirection: 'row', alignItems: 'flex-end', gap: 0 },
  coinChip: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(241,213,138,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(241,213,138,0.4)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  coinText: { color: palette.gold300, fontSize: 16, fontWeight: typography.weight.heavy },
  kudosCard: {
    width: 290,
    borderRadius: radius.lg + 2,
    padding: 16,
    gap: 12,
    boxShadow: '0 18px 40px rgba(62, 8, 24, 0.35)',
  },
  kudosTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kudosCoins: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: palette.gold100,
  },
  kudosCoinText: { color: palette.gold700, fontSize: 13, fontWeight: typography.weight.heavy },
  kudosText: {
    color: palette.neutral900,
    fontSize: 16,
    fontWeight: typography.weight.bold,
    textAlign: 'left',
  },
  reactions: { flexDirection: 'row', gap: 6 },
  reaction: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reactionText: { fontSize: 13, fontWeight: typography.weight.heavy },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: typography.weight.heavy },
  avatars: { flexDirection: 'row' },
  miniAvatar: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: { color: palette.neutral0, fontSize: 12, fontWeight: typography.weight.heavy },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  podiumCol: { width: 92, alignItems: 'center', gap: 6 },
  podiumAvatar: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    borderWidth: 3,
    backgroundColor: palette.neutral0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  podiumName: { color: palette.maroon900, fontSize: 13, fontWeight: typography.weight.heavy },
  podiumBar: {
    width: '100%',
    borderTopLeftRadius: radius.md + 4,
    borderTopRightRadius: radius.md + 4,
    alignItems: 'center',
    paddingTop: 10,
    gap: 2,
  },
  podiumPlace: { fontSize: 28, fontWeight: typography.weight.heavy },
  podiumAvg: { fontSize: 13, fontWeight: typography.weight.heavy },
});

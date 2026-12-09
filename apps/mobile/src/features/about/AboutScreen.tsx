import { minTouchTarget, palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { appInfo } from '../../shared/appInfo';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { BrandBackdrop } from '../auth/ui/BrandBackdrop';
import { Section, Row } from '../profile/ui/controls';
import { PRIVACY_URL, docSections, type AboutDoc } from './content';

const FEATURES: { id: string; icon: IconName }[] = [
  { id: 'steps', icon: 'footprints' },
  { id: 'badges', icon: 'award' },
  { id: 'kudos', icon: 'heart' },
  { id: 'challenges', icon: 'flag' },
];

const ROWS: { id: AboutDoc | 'feedback'; icon: IconName }[] = [
  { id: 'privacy', icon: 'shield' },
  { id: 'terms', icon: 'file' },
  { id: 'feedback', icon: 'help' },
];

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING = { size: 82, stroke: 10 };
const RING_R = (RING.size - RING.stroke) / 2;
const RING_LENGTH = 2 * Math.PI * RING_R;

export function AboutScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<AboutDoc | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.lg }}
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        bounces={false}
      >
        <View style={[styles.hero, { paddingTop: insets.top + spacing.sm }]}>
          <BrandBackdrop id="about" />
          <View style={styles.heroBar} />
          <Logo />
          <Text style={styles.appName} accessibilityRole="header">
            {t('app.name')}
          </Text>
          <View
            style={styles.version}
            accessible
            accessibilityLabel={t('about.versionA11y', {
              version: appInfo.version,
              build: appInfo.build,
            })}
          >
            <Text style={styles.versionText}>{`v${appInfo.version} (${appInfo.build})`}</Text>
          </View>
        </View>

        <View style={styles.body}>
          <Section>
            <Text style={[styles.intro, { color: colors.textPrimary }]}>{t('about.intro')}</Text>
            <View style={styles.features}>
              {FEATURES.map(({ id, icon }) => (
                <View key={id} style={[styles.feature, { backgroundColor: colors.background }]}>
                  <View style={[styles.featureIcon, { backgroundColor: colors.primaryMuted }]}>
                    <Icon name={icon} color={colors.primary} size={18} />
                  </View>
                  <Text
                    style={[styles.featureText, { color: colors.textPrimary }]}
                    numberOfLines={2}
                  >
                    {t(`about.features.${id}`)}
                  </Text>
                </View>
              ))}
            </View>
          </Section>

          <Section style={styles.rows}>
            {ROWS.map(({ id, icon }) => (
              <Row
                key={id}
                icon={icon}
                label={t(`about.rows.${id}`)}
                onPress={() => (id === 'feedback' ? router.push('/help') : setSheet(id))}
              />
            ))}
          </Section>
        </View>
      </ScrollView>

      <StatusBar style="light" />
      <PressableScale
        onPress={goBack}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        style={[styles.back, { top: insets.top + spacing.sm }]}
      >
        <Icon name="back" color={palette.neutral0} size={22} />
      </PressableScale>

      <BottomSheet
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        title={sheet ? t(`about.rows.${sheet}`) : undefined}
        heightRatio={0.7}
      >
        <ScrollView contentContainerStyle={styles.sheet} bounces={false}>
          {sheet && (
            <>
              <Text style={[styles.updated, { color: colors.textSecondary }]}>
                {t('about.updated', {
                  date: new Intl.DateTimeFormat(i18n.language, {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    timeZone: 'UTC',
                  }).format(new Date('2026-12-01T00:00:00Z')),
                })}
              </Text>
              {docSections[sheet].map((section) => (
                <View key={section} style={styles.para}>
                  <Text style={[styles.paraTitle, { color: colors.textPrimary }]}>
                    {t(`about.${sheet}.${section}.title`)}
                  </Text>
                  <Text style={[styles.paraBody, { color: colors.textSecondary }]}>
                    {t(`about.${sheet}.${section}.body`)}
                  </Text>
                </View>
              ))}
              {sheet === 'privacy' && (
                <PressableScale
                  onPress={() => void Linking.openURL(PRIVACY_URL)}
                  accessibilityRole="link"
                  style={[styles.fullLink, { backgroundColor: colors.surfaceMuted }]}
                >
                  <Text style={[styles.fullLinkText, { color: colors.primary }]}>
                    {t('about.privacy.full')}
                  </Text>
                  <Icon name="chevron" color={colors.primary} size={16} />
                </PressableScale>
              )}
            </>
          )}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

/** White app tile with the goal ring drawing itself in. */
function Logo() {
  const reduceMotion = useReduceMotion();
  const [draw] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) {
      draw.setValue(1);
      return;
    }
    Animated.timing(draw, {
      toValue: 1,
      duration: 1200,
      delay: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [draw, reduceMotion]);

  const c = RING.size / 2;
  return (
    <View
      style={styles.logo}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={RING.size} height={RING.size}>
        <Circle
          cx={c}
          cy={c}
          r={RING_R}
          stroke={palette.maroon100}
          strokeWidth={RING.stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={c}
          cy={c}
          r={RING_R}
          stroke={palette.maroon500}
          strokeWidth={RING.stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${RING_LENGTH} ${RING_LENGTH}`}
          strokeDashoffset={draw.interpolate({
            inputRange: [0, 1],
            outputRange: [RING_LENGTH, RING_LENGTH * 0.2],
          })}
          transform={`rotate(-90 ${c} ${c})`}
        />
      </Svg>
      <View style={styles.logoIcon}>
        <Icon name="footprints" color={palette.gold500} size={30} strokeWidth={2.2} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fullLink: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  fullLinkText: { fontSize: 15, fontWeight: '700' },
  screen: { flex: 1 },
  hero: {
    alignItems: 'center',
    paddingBottom: spacing.xxl,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
    backgroundColor: palette.maroon500,
  },
  heroBar: { height: minTouchTarget + 4 },
  back: {
    position: 'absolute',
    start: spacing.lg,
    width: minTouchTarget + 4,
    height: minTouchTarget + 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(94,14,38,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    marginTop: spacing.xs,
    width: 112,
    height: 112,
    borderRadius: 32,
    backgroundColor: palette.neutral0,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 18px 40px rgba(0,0,0,0.28)',
  },
  logoIcon: { position: 'absolute' },
  appName: {
    marginTop: spacing.lg,
    color: palette.neutral0,
    fontSize: 26,
    fontWeight: typography.weight.heavy,
  },
  version: {
    marginTop: spacing.sm,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
  },
  versionText: { color: palette.neutral0, fontSize: 13, fontWeight: typography.weight.bold },
  body: { padding: spacing.lg, gap: spacing.lg },
  intro: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: typography.weight.semibold,
    textAlign: 'left',
  },
  features: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  feature: {
    flexBasis: '45%',
    flexGrow: 1,
    minHeight: 52,
    borderRadius: radius.md,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: { flex: 1, fontSize: 13, fontWeight: typography.weight.bold, textAlign: 'left' },
  rows: { paddingVertical: spacing.xs, gap: 0 },
  sheet: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md },
  updated: { fontSize: 12, fontWeight: typography.weight.bold, textAlign: 'left' },
  para: { gap: 4 },
  paraTitle: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  paraBody: { fontSize: 14, lineHeight: 21, textAlign: 'left' },
});

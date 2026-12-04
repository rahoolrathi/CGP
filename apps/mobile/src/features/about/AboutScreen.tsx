import { minTouchTarget, palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { docSections, licences, releases, type AboutDoc } from './content';

type Sheet = 'whatsNew' | AboutDoc | 'licences';

const ROWS: { id: Sheet | 'feedback'; icon: IconName }[] = [
  { id: 'whatsNew', icon: 'sparkles' },
  { id: 'privacy', icon: 'shield' },
  { id: 'terms', icon: 'file' },
  { id: 'licences', icon: 'code' },
  { id: 'feedback', icon: 'help' },
];

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING = { size: 82, stroke: 10 };
const RING_R = (RING.size - RING.stroke) / 2;
const RING_LENGTH = 2 * Math.PI * RING_R;

export function AboutScreen() {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<Sheet | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, { paddingTop: insets.top + spacing.sm }]}>
          <BrandBackdrop id="about" />
          <View style={styles.heroBar}>
            <PressableScale
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              style={styles.back}
            >
              <Icon name="back" color={palette.neutral0} size={22} />
            </PressableScale>
          </View>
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
          <Section style={styles.rows}>
            {ROWS.map(({ id, icon }) => (
              <Row
                key={id}
                icon={icon}
                label={t(`about.rows.${id}`)}
                onPress={() => (id === 'feedback' ? router.push('/help') : setSheet(id))}
                end={
                  id === 'whatsNew' ? (
                    <View style={styles.rowEnd}>
                      <View style={[styles.newTag, { backgroundColor: colors.primary }]}>
                        <Text style={[styles.newText, { color: colors.onPrimary }]}>
                          {t('badges.new')}
                        </Text>
                      </View>
                      <Icon name="chevron" color={colors.textSecondary} size={18} />
                    </View>
                  ) : undefined
                }
              />
            ))}
          </Section>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              {t('about.madeIn')}
            </Text>
            <Text style={[styles.footerSmall, { color: colors.textSecondary }]}>
              {t('about.rights', {
                year: (2026).toLocaleString(i18n.language, { useGrouping: false }),
              })}
            </Text>
          </View>
        </View>
      </ScrollView>

      <BottomSheet
        visible={sheet !== null}
        onClose={() => setSheet(null)}
        title={sheet ? t(`about.rows.${sheet}`) : undefined}
        heightRatio={sheet === 'licences' ? undefined : 0.7}
      >
        <ScrollView contentContainerStyle={styles.sheet} bounces={false}>
          {sheet === 'whatsNew' &&
            releases.map((release, index) => (
              <View key={release.version} style={styles.release}>
                <View style={styles.rail}>
                  <View
                    style={[
                      styles.railDot,
                      index === 0
                        ? { backgroundColor: colors.primary, borderColor: colors.primaryMuted }
                        : { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  />
                  {index < releases.length - 1 && (
                    <View style={[styles.railLine, { backgroundColor: colors.border }]} />
                  )}
                </View>
                <View style={styles.releaseText}>
                  <View style={styles.releaseHead}>
                    <Text style={[styles.releaseVersion, { color: colors.textPrimary }]}>
                      {release.version}
                    </Text>
                    <Text style={[styles.releaseDate, { color: colors.textSecondary }]}>
                      {new Intl.DateTimeFormat(i18n.language, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        timeZone: 'UTC',
                      }).format(new Date(`${release.date}T00:00:00Z`))}
                    </Text>
                  </View>
                  {release.items.map((item) => (
                    <View key={item} style={styles.bullet}>
                      <View style={[styles.bulletDot, { backgroundColor: colors.coin }]} />
                      <Text style={[styles.bulletText, { color: colors.textSecondary }]}>
                        {t(`about.releases.${item}`)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}

          {(sheet === 'privacy' || sheet === 'terms') && (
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
            </>
          )}

          {sheet === 'licences' && (
            <View
              style={[
                styles.licences,
                { backgroundColor: scheme === 'dark' ? colors.surfaceMuted : colors.background },
              ]}
            >
              {licences.map(([name, licence], index) => (
                <View
                  key={name}
                  style={[
                    styles.licence,
                    index > 0 && {
                      borderTopColor: colors.border,
                      borderTopWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Text style={[styles.licenceName, { color: colors.textPrimary }]}>{name}</Text>
                  <View style={[styles.licenceTag, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.licenceText, { color: colors.textSecondary }]}>
                      {licence}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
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
  screen: { flex: 1 },
  hero: {
    alignItems: 'center',
    paddingBottom: spacing.xxl,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
    backgroundColor: palette.maroon500,
  },
  heroBar: { alignSelf: 'stretch', flexDirection: 'row', paddingHorizontal: spacing.lg },
  back: {
    width: minTouchTarget + 4,
    height: minTouchTarget + 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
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
  rows: { paddingVertical: spacing.xs, gap: 0 },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  newTag: { height: 22, paddingHorizontal: 8, borderRadius: radius.pill, justifyContent: 'center' },
  newText: { fontSize: 11, fontWeight: typography.weight.heavy },
  footer: { alignItems: 'center', gap: 4, paddingTop: spacing.sm },
  footerText: { fontSize: 13, fontWeight: typography.weight.bold },
  footerSmall: { fontSize: 12, fontWeight: typography.weight.semibold },
  sheet: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md },
  release: { flexDirection: 'row', gap: 14 },
  rail: { alignItems: 'center' },
  railDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, marginTop: 3 },
  railLine: { flex: 1, width: 2, marginTop: 4 },
  releaseText: { flex: 1, gap: 6, paddingBottom: spacing.sm },
  releaseHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  releaseVersion: { fontSize: 15, fontWeight: typography.weight.heavy },
  releaseDate: { fontSize: 12, fontWeight: typography.weight.bold },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  bulletText: { flex: 1, fontSize: 14, lineHeight: 20, textAlign: 'left' },
  updated: { fontSize: 12, fontWeight: typography.weight.bold, textAlign: 'left' },
  para: { gap: 4 },
  paraTitle: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  paraBody: { fontSize: 14, lineHeight: 21, textAlign: 'left' },
  licences: { borderRadius: radius.lg, overflow: 'hidden' },
  licence: {
    minHeight: 48,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  licenceName: { flex: 1, fontSize: 14, fontWeight: typography.weight.bold, textAlign: 'left' },
  licenceTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  licenceText: { fontSize: 12, fontWeight: typography.weight.heavy },
});

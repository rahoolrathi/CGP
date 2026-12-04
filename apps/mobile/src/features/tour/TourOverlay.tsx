import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BrandLoader } from '../../shared/ui/BrandLoader';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { useReduceMotion } from '../../shared/useReduceMotion';
import {
  measureTarget,
  tourActions,
  useTourState,
  TOUR_STEPS,
  type Frame,
  type TourStepId,
} from './tourStore';

const SCRIM = 'rgba(24, 10, 15, 0.8)';
/** Space between a control and the spotlight edge. */
const HALO = 8;

const LOOK: Record<TourStepId, { icon: IconName; tint: string; ink: string; round: boolean }> = {
  ring: { icon: 'timer', tint: palette.maroon100, ink: palette.maroon500, round: true },
  rank: { icon: 'trophy', tint: palette.gold100, ink: palette.gold700, round: false },
  water: { icon: 'droplet', tint: palette.water100, ink: palette.water500, round: true },
  kudos: { icon: 'heart', tint: palette.maroon100, ink: palette.maroon500, round: true },
  menu: { icon: 'menu', tint: palette.neutral100, ink: palette.neutral700, round: true },
};

/**
 * First-launch tour over the tab screens: a welcome card, then a spotlight that moves across
 * the main Home controls with a one-line hint for each. Shown once per install.
 */
export function TourOverlay() {
  const { phase } = useTourState();
  if (phase === 'idle') return null;
  return phase === 'welcome' ? <Welcome /> : <Spotlight />;
}

function Welcome() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [enter] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) return;
    Animated.spring(enter, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 5 }).start();
  }, [enter, reduceMotion]);

  return (
    <Animated.View style={[styles.fill, styles.welcomeWrap, { opacity: enter }]}>
      <View style={[styles.fill, { backgroundColor: SCRIM }]} />
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.welcome,
          {
            backgroundColor: colors.surface,
            marginBottom: insets.bottom + spacing.lg,
            transform: [
              { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) },
            ],
          },
        ]}
      >
        <BrandLoader size={76} label={false} />
        <Text
          style={[styles.welcomeTitle, { color: colors.textPrimary }]}
          accessibilityRole="header"
        >
          {t('tour.welcome')}
        </Text>
        <PressableScale
          onPress={tourActions.start}
          accessibilityRole="button"
          style={[styles.primary, styles.wide]}
        >
          <Text style={styles.primaryText}>{t('tour.start')}</Text>
        </PressableScale>
        <PressableScale
          onPress={tourActions.skip}
          accessibilityRole="button"
          style={[styles.ghost, styles.wide]}
        >
          <Text style={[styles.ghostText, { color: colors.textSecondary }]}>{t('tour.later')}</Text>
        </PressableScale>
      </Animated.View>
    </Animated.View>
  );
}

function Spotlight() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const { step } = useTourState();
  const id = TOUR_STEPS[step] ?? 'ring';
  const look = LOOK[id];
  const last = step === TOUR_STEPS.length - 1;

  const [frame, setFrame] = useState<Frame | null>(null);
  const [geo] = useState(() => ({
    x: new Animated.Value(screenW / 2),
    y: new Animated.Value(screenH / 2),
    w: new Animated.Value(0),
    h: new Animated.Value(0),
  }));
  const [card] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));

  // Find the control, then glide the spotlight to it.
  useEffect(() => {
    let live = true;
    void measureTarget(id).then((found) => {
      if (!live) return;
      if (!found) {
        tourActions.next();
        return;
      }
      const f: Frame = {
        x: found.x - HALO,
        y: found.y - HALO,
        width: found.width + HALO * 2,
        height: found.height + HALO * 2,
      };
      setFrame(f);
      const to = { x: f.x, y: f.y, w: f.width, h: f.height };
      card.setValue(0);
      if (reduceMotion) {
        (Object.keys(to) as (keyof typeof to)[]).forEach((k) => geo[k].setValue(to[k]));
        card.setValue(1);
      } else {
        Animated.parallel([
          ...(Object.keys(to) as (keyof typeof to)[]).map((k) =>
            Animated.spring(geo[k], {
              toValue: to[k],
              useNativeDriver: false,
              speed: 14,
              bounciness: 6,
            }),
          ),
          Animated.timing(card, {
            toValue: 1,
            duration: 260,
            delay: 160,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
        ]).start();
      }
      AccessibilityInfo.announceForAccessibility(
        `${t(`tour.steps.${id}.title`)}. ${t(`tour.steps.${id}.body`)}`,
      );
    });
    return () => {
      live = false;
    };
  }, [id, geo, card, reduceMotion, t]);

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  const round = (f: Frame | null) =>
    f && look.round ? Math.min(f.width, f.height) / 2 : radius.xl + 4;
  const corner = round(frame);
  const below = frame ? frame.y + frame.height / 2 < screenH / 2 : true;
  const centreX = frame ? frame.x + frame.width / 2 : screenW / 2;
  const arrowLeft = Math.min(Math.max(centreX - spacing.lg - 9, 20), screenW - spacing.lg * 2 - 38);
  const dir = I18nManager.isRTL;

  return (
    <View style={styles.fill} accessibilityViewIsModal>
      {/* Tapping anywhere moves on; the spotlight itself does not catch touches. */}
      <Pressable
        style={styles.fill}
        onPress={tourActions.next}
        accessibilityRole="button"
        accessibilityLabel={t(last ? 'tour.done' : 'tour.next')}
      />
      {/* Measured frames are physical, so the spotlight lays out left-to-right in Arabic too. */}
      <View pointerEvents="none" style={[styles.fill, styles.ltr]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.spot,
            {
              left: geo.x,
              top: geo.y,
              width: geo.w,
              height: geo.h,
              borderRadius: corner,
              boxShadow: `0 0 0 2400px ${SCRIM}`,
            },
          ]}
        />
        {frame && !reduceMotion ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.spot,
              styles.ring,
              {
                left: frame.x,
                top: frame.y,
                width: frame.width,
                height: frame.height,
                borderRadius: corner,
                opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
                transform: [
                  { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] }) },
                ],
              },
            ]}
          />
        ) : null}
      </View>

      {frame ? (
        <Animated.View
          style={[
            styles.card,
            below ? { top: frame.y + frame.height + 14 } : { bottom: screenH - frame.y + 14 },
            {
              backgroundColor: colors.surface,
              opacity: card,
              transform: [
                {
                  translateY: card.interpolate({
                    inputRange: [0, 1],
                    outputRange: [below ? -8 : 8, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View
            style={[
              styles.arrow,
              below ? styles.arrowTop : styles.arrowBottom,
              // The arrow follows the physical position of the control in both directions.
              // left/right swap in RTL, so pick the side that lands on the physical left.
              { backgroundColor: colors.surface, [dir ? 'right' : 'left']: arrowLeft },
            ]}
          />
          <View style={styles.cardHead}>
            <View style={[styles.cardIcon, { backgroundColor: look.tint }]}>
              <Icon name={look.icon} color={look.ink} size={22} strokeWidth={2.2} />
            </View>
            <View style={styles.cardText}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                {t(`tour.steps.${id}.title`)}
              </Text>
              <Text style={[styles.cardBody, { color: colors.textSecondary }]}>
                {t(`tour.steps.${id}.body`)}
              </Text>
            </View>
          </View>
          <View style={styles.cardFoot}>
            <View style={styles.dots} accessibilityLabel={`${step + 1} / ${TOUR_STEPS.length}`}>
              {TOUR_STEPS.map((s, i) => (
                <View
                  key={s}
                  style={[
                    styles.dot,
                    {
                      width: i === step ? 20 : 7,
                      backgroundColor: i === step ? colors.primary : colors.surfaceMuted,
                    },
                  ]}
                />
              ))}
            </View>
            {!last ? (
              <PressableScale
                onPress={tourActions.skip}
                accessibilityRole="button"
                style={styles.ghost}
              >
                <Text style={[styles.ghostText, { color: colors.textSecondary }]}>
                  {t('tour.skip')}
                </Text>
              </PressableScale>
            ) : null}
            <PressableScale
              onPress={tourActions.next}
              accessibilityRole="button"
              style={styles.primary}
            >
              <Text style={styles.primaryText}>{t(last ? 'tour.done' : 'tour.next')}</Text>
              <Icon
                name={last ? 'tick' : 'chevron'}
                color={palette.neutral0}
                size={16}
                strokeWidth={2.8}
              />
            </PressableScale>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  welcomeWrap: { justifyContent: 'flex-end', zIndex: 2000 },
  welcome: {
    marginHorizontal: spacing.md,
    borderRadius: 28,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: typography.weight.heavy,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  wide: { alignSelf: 'stretch', height: 54 },
  ltr: { direction: 'ltr' },
  spot: { position: 'absolute' },
  ring: { borderWidth: 2, borderColor: palette.gold300 },
  card: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    borderRadius: 22,
    padding: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
    boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
  },
  arrow: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 4,
    transform: [{ rotate: '45deg' }],
  },
  arrowTop: { top: -8 },
  arrowBottom: { bottom: -8 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: { flex: 1, gap: 2 },
  cardTitle: { fontSize: 17, fontWeight: typography.weight.heavy },
  cardBody: { fontSize: 14, lineHeight: 19 },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dots: { flex: 1, flexDirection: 'row', gap: 5 },
  dot: { height: 7, borderRadius: 4 },
  primary: {
    height: 46,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    backgroundColor: palette.maroon500,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    boxShadow: '0 8px 18px rgba(138, 21, 56, 0.3)',
  },
  primaryText: { color: palette.neutral0, fontSize: 15, fontWeight: typography.weight.heavy },
  ghost: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostText: { fontSize: 15, fontWeight: typography.weight.bold },
});

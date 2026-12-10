import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  ActivityIndicator,
  AppState,
  BackHandler,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  askForPermission,
  getHealthStatus,
  openHealthConnect,
  openHealthConnectStore,
  type HealthStatus,
} from '../activity/healthConnect';
import { sessionActions, useSession } from '../auth/data/session';
import { GOAL_MAX, GOAL_MIN, GOAL_STEP } from '../profile/data/model';
import { profileActions, useProfileState } from '../profile/data/profileStore';
import { preferences } from '../../shared/storage';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { AppText } from '../../shared/ui/AppText';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { FadeUp } from '../../shared/ui/motion';
import { PressableScale } from '../../shared/ui/PressableScale';
import { ProgressRing } from '../../shared/ui/ProgressRing';
import { setupActions } from './setupStore';

type Step = 0 | 1 | 2;
const STEPS = 3;
const DEFAULT_GOAL = 8_000;
const PRESETS = [6_000, 8_000, 10_000, 12_000] as const;
/** The dial reads 2k–20k; goals above that simply fill it. */
const DIAL_MAX = 20_000;

type Level = 'easy' | 'steady' | 'active' | 'athlete';
const levelOf = (goal: number): Level =>
  goal < 6_000 ? 'easy' : goal < 9_000 ? 'steady' : goal < 12_500 ? 'active' : 'athlete';

/**
 * First run after sign-in: connect Health Connect, allow notifications, pick a daily goal.
 * Each step can be put off; Home and Settings offer them again later.
 */
export function SetupScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { employee } = useSession();
  const [step, setStep] = useState<Step>(0);

  // Hold back Home's own Health Connect prompt and the push prompt while this screen asks.
  useEffect(() => {
    sessionActions.setHealthSetup('asking');
    void profileActions.load();
  }, []);

  const finish = useCallback(() => {
    sessionActions.setHealthSetup('none');
    if (employee) setupActions.finish(employee.id);
    router.replace('/');
  }, [employee]);

  const next = useCallback(() => {
    if (step === STEPS - 1) finish();
    else setStep((step + 1) as Step);
  }, [finish, step]);

  // Android back steps back through the setup instead of leaving it.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      setStep((step - 1) as Step);
      return true;
    });
    return () => sub.remove();
  }, [step]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.top}>
        <View
          style={styles.dots}
          accessible
          accessibilityLabel={t('setup.stepOf', { n: step + 1, total: STEPS })}
        >
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  width: i === step ? 28 : 10,
                  backgroundColor: i <= step ? colors.primary : colors.border,
                },
              ]}
            />
          ))}
        </View>
        <PressableScale onPress={next} accessibilityRole="button" hitSlop={8} style={styles.later}>
          <AppText tone="secondary" style={styles.laterText}>
            {t('setup.later')}
          </AppText>
        </PressableScale>
      </View>

      {step === 0 && <HealthStep key="health" onDone={next} />}
      {step === 1 && <NotifyStep key="notify" onDone={next} />}
      {step === 2 && <GoalStep key="goal" onDone={finish} />}
    </SafeAreaView>
  );
}

function HeroTile({ icon, tone }: { icon: IconName; tone: 'maroon' | 'gold' }) {
  const maroon = tone === 'maroon';
  return (
    <View
      style={[
        styles.hero,
        maroon
          ? { backgroundColor: palette.maroon500, shadowColor: palette.maroon500 }
          : { backgroundColor: palette.gold500, shadowColor: palette.gold500 },
      ]}
    >
      <Icon name={icon} size={60} color={maroon ? palette.neutral0 : palette.maroon900} />
    </View>
  );
}

function PrimaryButton({
  label,
  onPress,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ busy }}
      style={[styles.primary, { backgroundColor: colors.primary }]}
    >
      {busy ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <Text style={[styles.primaryText, { color: colors.onPrimary }]}>{label}</Text>
      )}
    </PressableScale>
  );
}

function DoneBadge({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.doneBadge, { backgroundColor: colors.surface }]}>
      <Icon name="check" size={16} color={colors.success} />
      <AppText variant="caption" style={{ color: colors.success, fontWeight: '700' }}>
        {label}
      </AppText>
    </View>
  );
}

const HEALTH_ITEMS: readonly { key: string; icon: IconName }[] = [
  { key: 'steps', icon: 'footprints' },
  { key: 'distance', icon: 'route' },
  { key: 'active', icon: 'timer' },
  { key: 'calories', icon: 'flame' },
];

function HealthStep({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [status, setStatus] = useState<HealthStatus | 'checking'>('checking');
  const [busy, setBusy] = useState(false);
  // "Don't allow" was chosen: say what that means and offer Health Connect's own settings,
  // because Android stops showing the dialog after it is declined twice.
  const [declined, setDeclined] = useState(false);

  // Now, and on coming back from the Play Store or Health Connect.
  useEffect(() => {
    let live = true;
    const check = () =>
      getHealthStatus()
        .catch((): HealthStatus => 'unavailable')
        .then((found) => {
          if (live) setStatus(found);
        });
    void check();
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check();
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  const connect = async () => {
    if (status === 'ready') return onDone();
    if (status === 'unavailable' || status === 'needsUpdate') {
      await openHealthConnectStore().catch(() => undefined);
      return;
    }
    if (declined) {
      openHealthConnect('needsPermission');
      return;
    }
    setBusy(true);
    try {
      // The same dialog grants background reading, so Home need not ask for it again.
      preferences.set('healthBackgroundAsked', '1');
      const result = await askForPermission().catch((): HealthStatus => 'needsPermission');
      setStatus(result);
      if (result === 'ready') onDone();
      else if (result === 'needsPermission') {
        setDeclined(true);
        AccessibilityInfo.announceForAccessibility(t('setup.health.declined'));
      }
    } finally {
      setBusy(false);
    }
  };

  const action =
    status === 'ready'
      ? t('setup.continue')
      : status === 'unavailable' || status === 'needsUpdate'
        ? t('setup.health.install')
        : declined
          ? t('setup.health.openSettings')
          : t('setup.health.connect');

  return (
    <>
      <FadeUp style={styles.body}>
        <HeroTile icon="activity" tone="maroon" />
        <AppText variant="headline" style={styles.title} accessibilityRole="header">
          {t('setup.health.title')}
        </AppText>
        <View style={styles.chips}>
          {HEALTH_ITEMS.map((item) => (
            <View key={item.key} style={styles.chip}>
              <View style={[styles.chipIcon, { backgroundColor: colors.surface }]}>
                <Icon name={item.icon} size={22} color={colors.primary} />
              </View>
              <AppText variant="caption" tone="secondary" numberOfLines={1}>
                {t(`setup.health.items.${item.key}`)}
              </AppText>
            </View>
          ))}
        </View>
        {status === 'ready' ? (
          <DoneBadge label={t('setup.health.connected')} />
        ) : declined ? (
          <View style={styles.note} accessibilityLiveRegion="polite">
            <Icon name="alert" size={16} color={palette.ember500} />
            <AppText variant="caption" tone="secondary" style={styles.noteText}>
              {t('setup.health.declined')}
            </AppText>
          </View>
        ) : (
          <View style={styles.note}>
            <Icon name="shield" size={16} color={colors.success} />
            <AppText variant="caption" tone="secondary">
              {t('setup.health.readOnly')}
            </AppText>
          </View>
        )}
      </FadeUp>
      <PrimaryButton
        label={action}
        onPress={() => void connect()}
        busy={busy || status === 'checking'}
      />
    </>
  );
}

const NOTIFY_ITEMS: readonly { key: string; icon: IconName; when: string }[] = [
  { key: 'goal', icon: 'check', when: 'now' },
  { key: 'kudos', icon: 'heart', when: 'minutes' },
  { key: 'rank', icon: 'trophy', when: 'hour' },
];

function NotifyStep({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [granted, setGranted] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void Notifications.getPermissionsAsync()
      .then((p) => setGranted(p.granted))
      .catch(() => undefined);
  }, []);

  const allow = async () => {
    if (granted) return onDone();
    setBusy(true);
    try {
      const current = await Notifications.getPermissionsAsync();
      if (current.granted || !current.canAskAgain) return onDone();
      const asked = await Notifications.requestPermissionsAsync();
      setGranted(asked.granted);
      onDone();
    } catch {
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <FadeUp style={styles.body}>
        <HeroTile icon="bell" tone="gold" />
        <AppText variant="headline" style={styles.title} accessibilityRole="header">
          {t('setup.notify.title')}
        </AppText>
        <View style={styles.previews}>
          {NOTIFY_ITEMS.map((item, index) => (
            <View
              key={item.key}
              style={[
                styles.preview,
                {
                  backgroundColor: colors.surface,
                  opacity: 1 - index * 0.12,
                  transform: [{ scale: 1 - index * 0.04 }],
                },
              ]}
            >
              <View style={styles.previewIcon}>
                <Icon name={item.icon} size={18} color={palette.gold300} />
              </View>
              <View style={styles.previewText}>
                <View style={styles.previewHead}>
                  <AppText variant="caption" tone="secondary">
                    {t('app.name')}
                  </AppText>
                  <AppText variant="caption" tone="secondary">
                    {t(`setup.notify.when.${item.when}`)}
                  </AppText>
                </View>
                <AppText style={styles.previewTitle} numberOfLines={1}>
                  {t(`setup.notify.items.${item.key}`)}
                </AppText>
              </View>
            </View>
          ))}
        </View>
        {granted && <DoneBadge label={t('setup.notify.on')} />}
      </FadeUp>
      <PrimaryButton
        label={granted ? t('setup.continue') : t('setup.notify.allow')}
        onPress={() => void allow()}
        busy={busy}
      />
    </>
  );
}

function GoalStep({ onDone }: { onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { profile } = useProfileState();
  const [goal, setGoal] = useState(DEFAULT_GOAL);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const touched = useRef(false);

  // Start from the goal already saved, until the person changes it.
  const saved = profile?.settings.dailyGoal;
  useEffect(() => {
    if (saved && !touched.current) setGoal(saved);
  }, [saved]);

  const change = (value: number) => {
    touched.current = true;
    setFailed(false);
    setGoal(Math.min(GOAL_MAX, Math.max(GOAL_MIN, value)));
  };

  const save = async () => {
    if (saved === goal) return onDone();
    setBusy(true);
    if (!profile) await profileActions.load(true);
    const ok = await profileActions.setSetting('dailyGoal', goal);
    setBusy(false);
    if (ok) onDone();
    else setFailed(true);
  };

  const level = levelOf(goal);
  const levelColor =
    level === 'easy' || level === 'steady'
      ? colors.success
      : level === 'active'
        ? palette.gold700
        : colors.primary;
  const progress = (goal - GOAL_MIN) / (DIAL_MAX - GOAL_MIN);
  const format = (n: number) => n.toLocaleString(i18n.language);

  return (
    <>
      <FadeUp style={styles.body}>
        <AppText variant="headline" style={styles.title} accessibilityRole="header">
          {t('setup.goal.title')}
        </AppText>
        <View style={styles.dialRow}>
          <RoundButton
            icon="minus"
            label={t('setup.goal.less')}
            onPress={() => change(goal - GOAL_STEP)}
            disabled={goal <= GOAL_MIN}
          />
          <ProgressRing
            size={176}
            stroke={14}
            progress={progress}
            track={colors.primaryMuted}
            color={colors.primary}
          >
            <View
              style={styles.dialCenter}
              accessible
              accessibilityLiveRegion="polite"
              accessibilityLabel={t('setup.goal.a11y', { steps: format(goal) })}
            >
              <Text style={[styles.goalNumber, { color: colors.textPrimary }]}>{format(goal)}</Text>
              <AppText variant="caption" tone="secondary">
                {t('setup.goal.perDay')}
              </AppText>
              <AppText variant="caption" style={[styles.level, { color: levelColor }]}>
                {t(`setup.goal.level.${level}`)}
              </AppText>
            </View>
          </ProgressRing>
          <RoundButton
            icon="plus"
            label={t('setup.goal.more')}
            onPress={() => change(goal + GOAL_STEP)}
            disabled={goal >= GOAL_MAX}
          />
        </View>
        <View style={styles.presets}>
          {PRESETS.map((value) => {
            const on = value === goal;
            return (
              <PressableScale
                key={value}
                onPress={() => change(value)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t('setup.goal.a11y', { steps: format(value) })}
                style={[
                  styles.preset,
                  on
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text
                  style={[styles.presetText, { color: on ? colors.onPrimary : colors.textPrimary }]}
                >
                  {t('setup.goal.thousands', { n: format(value / 1000) })}
                </Text>
              </PressableScale>
            );
          })}
        </View>
        {failed && (
          <AppText
            variant="caption"
            style={{ color: colors.danger }}
            accessibilityLiveRegion="polite"
          >
            {t('common.saveFailed')}
          </AppText>
        )}
      </FadeUp>
      <PrimaryButton label={t('setup.goal.start')} onPress={() => void save()} busy={busy} />
    </>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.round, { backgroundColor: colors.surface, opacity: disabled ? 0.4 : 1 }]}
    >
      <Icon name={icon} size={22} color={colors.primary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    marginTop: spacing.sm,
  },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { height: 6, borderRadius: 3 },
  later: { minHeight: 48, minWidth: 48, alignItems: 'flex-end', justifyContent: 'center' },
  laterText: { fontWeight: typography.weight.semibold },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  hero: {
    width: 128,
    height: 128,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  title: { textAlign: 'center', fontWeight: typography.weight.heavy },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: { width: 72, alignItems: 'center', gap: 6 },
  chipIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  noteText: { flexShrink: 1 },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  previews: { alignSelf: 'stretch', gap: spacing.sm },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: spacing.md,
    elevation: 2,
  },
  previewIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: palette.maroon500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewText: { flex: 1, minWidth: 0 },
  previewHead: { flexDirection: 'row', justifyContent: 'space-between' },
  previewTitle: { fontWeight: typography.weight.bold },
  dialCenter: { alignItems: 'center' },
  goalNumber: {
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  level: { marginTop: spacing.xs, fontWeight: typography.weight.bold },
  dialRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  presets: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
  preset: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: { fontSize: 14, fontWeight: typography.weight.bold },
  primary: {
    minHeight: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: 17, fontWeight: typography.weight.bold },
});

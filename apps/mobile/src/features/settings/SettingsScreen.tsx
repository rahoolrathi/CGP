import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { supportedLanguages } from '@cgb/i18n';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Animated, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { appInfo } from '../../shared/appInfo';
import { changeLanguage, currentLanguage } from '../../shared/i18n';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { initialsOf } from '../../shared/navigation/SideDrawer';
import { themePreferences, useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { Toast, useToast } from '../../shared/ui/Toast';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { biometric } from '../auth/data/biometric';
import { BiometricPasswordSheet } from '../auth/ui/BiometricSheets';
import { useCurrentEmployee } from '../identity/currentEmployee';
import { profileActions, useProfileState } from '../profile/data/profileStore';
import { Row, Toggle } from '../profile/ui/controls';
import { AccountSheets, type AccountSheet } from '../profile/ui/AccountSheets';
import { DeleteAccountSheet } from './DeleteAccountSheet';

type ThemePref = (typeof themePreferences)[number];

/** Colours of the little app drawn inside each theme tile. */
const PREVIEW = {
  light: { bg: palette.neutral50, tile: palette.neutral0, line: palette.neutral300 },
  dark: { bg: '#1F1B1A', tile: palette.neutral800, line: palette.neutral700 },
} as const;

const LANGUAGE_GLYPH: Record<string, string> = { en: 'Aa', ar: 'ع' };

export function SettingsScreen() {
  const { t } = useTranslation();
  const { colors, preference, setPreference } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  // A failed save rolls the control back; say so instead of flipping back silently.
  const saveSetting = async <K extends 'dailyGoal' | 'hideSteps'>(
    key: K,
    value: Parameters<typeof profileActions.setSetting<K>>[1],
  ) => {
    if (!(await profileActions.setSetting(key, value))) toast.show(t('common.saveFailed'), 'error');
  };
  const { profile } = useProfileState();
  const language = currentLanguage();
  const employee = useCurrentEmployee();
  const canFingerprint = biometric.supported();
  const [fingerprintOn, setFingerprintOn] = useState(
    () => biometric.employeeId() === employee.employeeId,
  );
  const [fingerprintSheet, setFingerprintSheet] = useState(false);
  // Account sheets open here, so closing them returns to Settings (not to Profile).
  const [sheet, setSheet] = useState<AccountSheet | null>(null);
  const [deleting, setDeleting] = useState(false);

  const signOutOthers = () =>
    Alert.alert(t('settings.signOutOthersConfirm.title'), t('settings.signOutOthersConfirm.body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.signOutOthersConfirm.confirm'),
        style: 'destructive',
        onPress: () => void endOtherSessions(),
      },
    ]);

  const endOtherSessions = async () => {
    const ended = await profileActions.signOutOtherDevices();
    if (ended === null) toast.show(t('settings.signOutOthersError'), 'error');
    else toast.show(t('settings.signedOutOthers', { count: ended }));
  };
  const [fingerprintBusy, setFingerprintBusy] = useState(false);

  const setFingerprint = (on: boolean) => {
    if (on) {
      setFingerprintSheet(true);
      return;
    }
    void biometric.disable();
    setFingerprintOn(false);
    toast.show(t('auth.biometric.turnedOff'));
  };

  const confirmFingerprint = async (password: string) => {
    setFingerprintBusy(true);
    const on = await biometric.enable(employee.employeeId, password, t('auth.biometric.prompt'));
    setFingerprintBusy(false);
    if (!on) return;
    setFingerprintSheet(false);
    setFingerprintOn(true);
    toast.show(t('auth.biometric.turnedOn'));
  };

  useEffect(() => {
    if (!profile) void profileActions.load();
  }, [profile]);

  const hidden = profile?.settings.hideSteps ?? false;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('settings.title')} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        bounces={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
      >
        {/* Like iOS Settings: who you are first, then your account. */}
        <GroupCard>
          <PressableScale
            onPress={() => router.navigate('/profile')}
            accessibilityRole="button"
            accessibilityLabel={`${employee.fullName}, ${t('settings.viewProfile')}`}
            style={styles.me}
          >
            {profile?.photoUrl ? (
              <Image source={{ uri: profile.photoUrl }} style={styles.meAvatar} />
            ) : (
              <View style={[styles.meAvatar, { backgroundColor: colors.primary }]}>
                <Text style={[styles.meInitials, { color: colors.onPrimary }]}>
                  {initialsOf(employee.fullName)}
                </Text>
              </View>
            )}
            <View style={styles.meText}>
              <Text style={[styles.meName, { color: colors.textPrimary }]} numberOfLines={1}>
                {employee.fullName}
              </Text>
              <Text style={[styles.meSub, { color: colors.textSecondary }]} numberOfLines={1}>
                {[employee.employeeId, employee.departmentName].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <Icon name="chevron" color={colors.textSecondary} size={20} />
          </PressableScale>
        </GroupCard>

        <Group title={t('settings.account')}>
          <View style={[styles.card, styles.generalCard]}>
            <Row
              icon="pencil"
              label={t('profile.edit')}
              onPress={() => router.push('/profile/edit')}
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Row
              icon="key"
              label={t('profile.changePassword')}
              onPress={() => setSheet('password')}
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Row icon="logout" label={t('settings.signOutOthers')} onPress={signOutOthers} />
          </View>
        </Group>

        <Group title={t('common.theme')}>
          <View
            style={[styles.card, styles.themeRow]}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('common.theme')}
          >
            {themePreferences.map((value) => (
              <ThemeTile
                key={value}
                value={value}
                label={t(`settings.themes.${value}`)}
                selected={preference === value}
                onPress={() => setPreference(value)}
              />
            ))}
          </View>
        </Group>

        <Group title={t('common.language')}>
          <View
            style={styles.card}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('common.language')}
          >
            {supportedLanguages.map((value, i) => {
              const on = value === language;
              return (
                <PressableScale
                  key={value}
                  onPress={() => void changeLanguage(value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(`settings.languages.${value}`)}
                  style={[
                    styles.langRow,
                    i > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.glyph,
                      { backgroundColor: on ? colors.primary : colors.primaryMuted },
                    ]}
                  >
                    <Text
                      style={[
                        styles.glyphText,
                        value === 'ar' && styles.glyphArabic,
                        { color: on ? colors.onPrimary : colors.primary },
                      ]}
                    >
                      {LANGUAGE_GLYPH[value] ?? value.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={[styles.langLabel, { color: colors.textPrimary }]}>
                    {t(`settings.languages.${value}`)}
                  </Text>
                  <Radio on={on} />
                </PressableScale>
              );
            })}
          </View>
        </Group>

        <Group title={t('settings.general')}>
          <View style={[styles.card, styles.generalCard]}>
            <Row
              icon={hidden ? 'eyeOff' : 'eye'}
              label={t('profile.hideSteps')}
              end={
                <Toggle
                  value={hidden}
                  label={t('profile.hideSteps')}
                  onChange={(value) => {
                    void saveSetting('hideSteps', value);
                    toast.show(t(value ? 'profile.hiddenOn' : 'profile.hiddenOff'));
                  }}
                />
              }
            />
            {canFingerprint ? (
              <>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <Row
                  icon="fingerprint"
                  label={t('auth.biometric.setting')}
                  end={
                    <Toggle
                      value={fingerprintOn}
                      label={t('auth.biometric.setting')}
                      onChange={setFingerprint}
                    />
                  }
                />
              </>
            ) : null}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Row
              icon="bell"
              label={t('notifications.settings')}
              onPress={() => router.push('/notifications?prefs=1')}
            />
          </View>
        </Group>

        <GroupCard>
          <View style={styles.generalCard}>
            <Row
              icon="logout"
              label={t('profile.signOut')}
              tone="danger"
              onPress={() => setSheet('signOut')}
            />
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Row
              icon="trash"
              label={t('settings.deleteAccount.row')}
              tone="danger"
              onPress={() => setDeleting(true)}
            />
          </View>
        </GroupCard>

        <Text style={[styles.version, { color: colors.textSecondary }]}>
          {`CGB Steps · v${appInfo.version} (${appInfo.build})`}
        </Text>
      </ScrollView>
      <AccountSheets
        sheet={sheet}
        devices={profile?.devices ?? []}
        onClose={() => setSheet(null)}
        onToast={(message) => toast.show(message)}
      />
      <DeleteAccountSheet visible={deleting} onClose={() => setDeleting(false)} />
      <BiometricPasswordSheet
        visible={fingerprintSheet}
        busy={fingerprintBusy}
        onClose={() => setFingerprintSheet(false)}
        onSubmit={(password) => void confirmFingerprint(password)}
      />
      <Toast
        message={toast.message}
        tone={toast.tone}
        id={toast.id}
        bottom={insets.bottom + 24}
        onHide={toast.hide}
      />
    </View>
  );
}

/** Small heading above a card, like grouped settings on iOS. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <Text style={[styles.groupTitle, { color: colors.textSecondary }]} accessibilityRole="header">
        {title}
      </Text>
      <GroupCard>{children}</GroupCard>
    </View>
  );
}

function GroupCard({ children }: { children: ReactNode }) {
  const { colors, scheme } = useTheme();
  return (
    <View
      style={[
        styles.cardFrame,
        {
          backgroundColor: colors.surface,
          boxShadow: scheme === 'dark' ? undefined : '0 4px 14px rgba(94, 14, 38, 0.05)',
          borderWidth: scheme === 'dark' ? StyleSheet.hairlineWidth : 0,
          borderColor: colors.border,
        },
      ]}
    >
      {children}
    </View>
  );
}

/** Round check that pops in when chosen. */
function Radio({ on, size = 24 }: { on: boolean; size?: number }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(on ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) pop.setValue(on ? 1 : 0);
    else
      Animated.spring(pop, {
        toValue: on ? 1 : 0,
        useNativeDriver: true,
        speed: 22,
        bounciness: 12,
      }).start();
  }, [on, pop, reduceMotion]);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: on ? colors.primary : colors.border,
        backgroundColor: on ? colors.primary : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Icon name="tick" color={colors.onPrimary} size={size * 0.6} strokeWidth={3.4} />
      </Animated.View>
    </View>
  );
}

/** A theme choice drawn as a tiny copy of the app, split in two for System. */
function ThemeTile({
  value,
  label,
  selected,
  onPress,
}: {
  value: ThemePref;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const left = value === 'dark' ? PREVIEW.dark : PREVIEW.light;
  const right = value === 'light' ? PREVIEW.light : PREVIEW.dark;

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[styles.tile, { borderColor: selected ? colors.primary : colors.surfaceMuted }]}
    >
      <View style={[styles.preview, { backgroundColor: left.bg }]}>
        <View style={[styles.previewHalf, { backgroundColor: right.bg }]} />
        <View style={styles.previewHero} />
        <View style={[styles.previewRing, { borderColor: left.line }]}>
          <View style={styles.previewArc} />
        </View>
        <View style={styles.previewTiles}>
          <View style={[styles.previewTile, { backgroundColor: left.tile }]} />
          <View style={[styles.previewTile, { backgroundColor: right.tile }]} />
        </View>
        <View style={[styles.previewLine, { width: '46%', backgroundColor: left.line }]} />
        <View
          style={[
            styles.previewLine,
            styles.previewLine2,
            { width: '30%', backgroundColor: left.line },
          ]}
        />
      </View>
      <View style={styles.tileFoot}>
        <Radio on={selected} size={18} />
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[
            styles.tileLabel,
            { color: selected ? colors.textPrimary : colors.textSecondary },
          ]}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  me: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 76,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  meAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meInitials: { fontSize: 20, fontWeight: typography.weight.heavy },
  meText: { flex: 1, minWidth: 0, gap: 2 },
  meName: { fontSize: 18, fontWeight: typography.weight.bold },
  meSub: { fontSize: 13 },
  screen: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.xl },
  group: { gap: 10 },
  groupTitle: {
    marginHorizontal: 4,
    fontSize: 13,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  cardFrame: { borderRadius: radius.xl, overflow: 'hidden' },
  card: {},
  themeRow: { flexDirection: 'row', gap: 10, padding: 14 },
  tile: {
    flex: 1,
    borderWidth: 2,
    borderRadius: 18,
    padding: 7,
    gap: 9,
    alignItems: 'center',
  },
  // The preview is a picture, so it keeps its layout in Arabic too.
  preview: {
    width: '100%',
    height: 104,
    borderRadius: 12,
    overflow: 'hidden',
    direction: 'ltr',
  },
  previewHalf: { position: 'absolute', top: 0, bottom: 0, left: '50%', right: 0 },
  previewHero: {
    position: 'absolute',
    left: 8,
    right: 8,
    top: 8,
    height: 30,
    borderRadius: 8,
    backgroundColor: palette.maroon500,
  },
  previewRing: {
    position: 'absolute',
    top: 26,
    left: '50%',
    marginLeft: -13,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 4,
  },
  previewArc: {
    position: 'absolute',
    top: -4,
    left: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 4,
    borderColor: 'transparent',
    borderTopColor: palette.gold500,
    borderRightColor: palette.gold500,
  },
  previewTiles: { position: 'absolute', left: 8, right: 8, top: 60, flexDirection: 'row', gap: 5 },
  previewTile: { flex: 1, height: 16, borderRadius: 5 },
  previewLine: { position: 'absolute', left: 8, top: 84, height: 6, borderRadius: 3 },
  previewLine2: { top: 94, height: 5, opacity: 0.6 },
  tileFoot: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  tileLabel: { flexShrink: 1, fontSize: 13, fontWeight: typography.weight.bold },
  langRow: {
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  glyph: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphText: { fontSize: 15, fontWeight: typography.weight.bold },
  glyphArabic: { fontSize: 20, lineHeight: 28 },
  langLabel: { flex: 1, fontSize: 16, fontWeight: typography.weight.bold },
  generalCard: { paddingHorizontal: spacing.lg, paddingVertical: 4 },
  divider: { height: StyleSheet.hairlineWidth },
  version: { alignSelf: 'center', fontSize: 12, fontWeight: typography.weight.semibold },
});

import { radius, spacing, typography } from '@cgb/ui-tokens';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { qatarToday } from '../../shared/dates';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { initialsOf } from '../../shared/navigation/SideDrawer';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { ProgressRing } from '../../shared/ui/ProgressRing';
import { Toast, useToast } from '../../shared/ui/Toast';
import { PrimaryButton } from '../auth/ui/PrimaryButton';
import { useCurrentEmployee } from '../identity/currentEmployee';
import {
  activityLevels,
  ageOn,
  bmiOf,
  completion,
  genders,
  HEIGHT_RANGE,
  interests,
  nationalities,
  WEIGHT_RANGE,
  type Interest,
  type ProfileDetails,
} from './data';
import { profileActions, useProfileState } from './data/profileStore';
import { Row, Section, Segmented, Stepper } from './ui/controls';
import { DateWheelSheet } from './ui/DateWheelSheet';
import { activityBars, BmiGauge, interestIcons, LevelBars } from './ui/health';
import { PhotoEditSheet } from './ui/PhotoEditSheet';

const EMPTY: ProfileDetails = {
  nationality: null,
  dateOfBirth: null,
  gender: null,
  heightCm: null,
  weightKg: null,
  activity: null,
  interests: [],
};

export function EditProfileScreen() {
  const { t, i18n } = useTranslation();
  // Opened right after sign-up: titled as a welcome step, with Skip instead of a back arrow.
  const welcome = useLocalSearchParams<{ welcome?: string }>().welcome === '1';
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const employee = useCurrentEmployee();
  const { profile } = useProfileState();
  const toast = useToast();
  const [draft, setDraft] = useState<ProfileDetails>(profile?.details ?? EMPTY);
  const [loaded, setLoaded] = useState(!!profile);
  const [sheet, setSheet] = useState<'nationality' | 'dob' | null>(null);
  const [saving, setSaving] = useState(false);
  const [photoSheet, setPhotoSheet] = useState(false);

  useEffect(() => {
    void profileActions.load();
  }, []);

  // Fill the form once, when the profile first arrives.
  if (profile && !loaded) {
    setLoaded(true);
    setDraft(profile.details);
  }

  const today = qatarToday();
  const thisYear = Number(today.slice(0, 4));
  const done = completion(draft);
  const age = ageOn(draft.dateOfBirth, today);
  const bmi = bmiOf(draft.heightCm, draft.weightKg);
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile?.details ?? EMPTY);
  const set = (patch: Partial<ProfileDetails>) => setDraft((d) => ({ ...d, ...patch }));
  const format = (n: number) => n.toLocaleString(i18n.language);
  const shadow = scheme === 'dark' ? undefined : '0 4px 14px rgba(94, 14, 38, 0.05)';

  const toggleInterest = (id: Interest) =>
    set({
      interests: draft.interests.includes(id)
        ? draft.interests.filter((x) => x !== id)
        : interests.filter((x) => x === id || draft.interests.includes(x)),
    });

  const save = async () => {
    setSaving(true);
    const ok = await profileActions.saveDetails(draft);
    setSaving(false);
    if (ok) router.back();
    else toast.show(t('auth.errors.network'), 'error');
  };

  const dobLabel = draft.dateOfBirth
    ? new Date(`${draft.dateOfBirth}T00:00:00Z`).toLocaleDateString(i18n.language, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : t('profile.select');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title={t(welcome ? 'profile.welcome.title' : 'profile.edit')}
        end={
          welcome ? (
            <PressableScale
              onPress={() => router.back()}
              accessibilityRole="button"
              style={styles.skip}
            >
              <Text style={[styles.skipText, { color: colors.primary }]}>
                {t('profile.welcome.skip')}
              </Text>
            </PressableScale>
          ) : undefined
        }
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {welcome ? (
          <Text style={[styles.welcome, { color: colors.textSecondary }]}>
            {t('profile.welcome.body')}
          </Text>
        ) : null}
        <View style={[styles.top, { backgroundColor: colors.surface, boxShadow: shadow }]}>
          <Pressable
            onPress={() => setPhotoSheet(true)}
            accessibilityRole="button"
            accessibilityLabel={t('profile.photo.change')}
          >
            <ProgressRing
              size={84}
              stroke={4}
              progress={done.share}
              track={colors.surfaceMuted}
              color={colors.coin}
            >
              <View style={[styles.avatar, { backgroundColor: colors.primaryMuted }]}>
                {profile?.photoUrl ? (
                  <Image source={{ uri: profile.photoUrl }} style={styles.avatarPhoto} />
                ) : (
                  <Text style={[styles.initials, { color: colors.primary }]}>
                    {initialsOf(employee.fullName)}
                  </Text>
                )}
              </View>
            </ProgressRing>
            <View
              style={[
                styles.editBadge,
                { backgroundColor: colors.primary, borderColor: colors.surface },
              ]}
            >
              <Icon name="camera" size={14} color="#FFFFFF" strokeWidth={2.2} />
            </View>
          </Pressable>
          <View style={styles.topText}>
            <View style={styles.pctRow}>
              <Text
                style={[styles.pct, { color: colors.textPrimary }]}
              >{`${Math.round(done.share * 100)}%`}</Text>
              <Text style={[styles.pctLabel, { color: colors.textSecondary }]}>
                {t('profile.complete')}
              </Text>
            </View>
            <View style={[styles.bar, { backgroundColor: colors.surfaceMuted }]}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${done.share * 100}%`,
                    backgroundColor: done.share === 1 ? colors.success : colors.coin,
                  },
                ]}
              />
            </View>
          </View>
        </View>

        <Section title={t('profile.about')}>
          <Row icon="user" label={t('profile.fields.name')} value={employee.fullName} locked />
          <Row icon="mail" label={t('auth.fields.workEmail')} value={employee.email} locked />
          <Row
            icon="flag"
            label={t('profile.fields.nationality')}
            value={
              draft.nationality ? t(`profile.nations.${draft.nationality}`) : t('profile.select')
            }
            onPress={() => setSheet('nationality')}
          />
          <Row
            icon="calendar"
            label={t('profile.fields.dateOfBirth')}
            value={dobLabel}
            onPress={() => setSheet('dob')}
            end={
              age !== null ? (
                <View style={[styles.agePill, { backgroundColor: colors.primaryMuted }]}>
                  <Text style={[styles.ageText, { color: colors.primary }]}>
                    {t('profile.yearsOld', { count: age })}
                  </Text>
                </View>
              ) : undefined
            }
          />
          <Segmented
            label={t('profile.fields.gender')}
            value={draft.gender}
            onChange={(gender) => set({ gender })}
            options={genders.map((g) => ({ value: g, label: t(`profile.gender.${g}`) }))}
          />
        </Section>

        <Section title={t('profile.body')}>
          <FieldLabel icon="ruler" text={t('profile.fields.height')} />
          <Stepper
            value={draft.heightCm ? format(draft.heightCm) : '—'}
            unit={t('profile.units.cm')}
            onMinus={() =>
              set({ heightCm: Math.max((draft.heightCm ?? 171) - 1, HEIGHT_RANGE.min) })
            }
            onPlus={() =>
              set({ heightCm: Math.min((draft.heightCm ?? 169) + 1, HEIGHT_RANGE.max) })
            }
            minusLabel={t('profile.less')}
            plusLabel={t('profile.more')}
          />
          <FieldLabel icon="scale" text={t('profile.fields.weight')} />
          <Stepper
            value={draft.weightKg ? format(draft.weightKg) : '—'}
            unit={t('profile.units.kg')}
            onMinus={() =>
              set({ weightKg: Math.max((draft.weightKg ?? 71) - 1, WEIGHT_RANGE.min) })
            }
            onPlus={() => set({ weightKg: Math.min((draft.weightKg ?? 69) + 1, WEIGHT_RANGE.max) })}
            minusLabel={t('profile.less')}
            plusLabel={t('profile.more')}
          />
          <BmiGauge bmi={bmi} />
        </Section>

        <Section title={t('profile.fields.activity')}>
          <View style={styles.grid}>
            {activityLevels.map((level) => {
              const on = draft.activity === level;
              return (
                <PressableScale
                  key={level}
                  onPress={() => set({ activity: level })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[
                    styles.level,
                    {
                      backgroundColor: on ? colors.primaryMuted : colors.background,
                      borderColor: on ? colors.primary : 'transparent',
                    },
                  ]}
                >
                  <LevelBars
                    level={activityBars[level]}
                    color={colors.primary}
                    muted={colors.surfaceMuted}
                  />
                  <Text
                    style={[styles.levelText, { color: on ? colors.primary : colors.textPrimary }]}
                  >
                    {t(`profile.activity.${level}`)}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </Section>

        <Section title={t('profile.interests')}>
          <View style={styles.chips}>
            {interests.map((id) => {
              const on = draft.interests.includes(id);
              return (
                <PressableScale
                  key={id}
                  onPress={() => toggleInterest(id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: on ? colors.primary : colors.background,
                    },
                  ]}
                >
                  <Icon
                    name={on ? 'tick' : interestIcons[id]}
                    color={on ? colors.onPrimary : colors.textSecondary}
                    size={16}
                    strokeWidth={on ? 3 : 2}
                  />
                  <Text
                    style={[styles.chipText, { color: on ? colors.onPrimary : colors.textPrimary }]}
                  >
                    {t(`profile.interestNames.${id}`)}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </Section>
      </ScrollView>

      <View
        style={[
          styles.saveBar,
          { paddingBottom: insets.bottom + spacing.md, backgroundColor: colors.background },
        ]}
      >
        <PrimaryButton
          label={t('profile.save')}
          onPress={() => void save()}
          disabled={!dirty}
          busy={saving}
        />
      </View>

      <BottomSheet
        visible={sheet === 'nationality'}
        onClose={() => setSheet(null)}
        title={t('profile.fields.nationality')}
      >
        <ScrollView contentContainerStyle={styles.list}>
          {nationalities.map((n) => {
            const on = draft.nationality === n;
            return (
              <Pressable
                key={n}
                onPress={() => {
                  set({ nationality: n });
                  setSheet(null);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={({ pressed }) => [
                  styles.option,
                  {
                    backgroundColor: on
                      ? colors.primaryMuted
                      : pressed
                        ? colors.background
                        : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[styles.optionText, { color: on ? colors.primary : colors.textPrimary }]}
                >
                  {t(`profile.nations.${n}`)}
                </Text>
                {on ? (
                  <Icon name="tick" color={colors.primary} size={20} strokeWidth={2.8} />
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </BottomSheet>

      <DateWheelSheet
        visible={sheet === 'dob'}
        value={draft.dateOfBirth ?? `${thisYear - 30}-01-01`}
        minYear={thisYear - 80}
        maxYear={thisYear - 16}
        onClose={() => setSheet(null)}
        onSave={(dateOfBirth) => {
          set({ dateOfBirth });
          setSheet(null);
        }}
      />
      <PhotoEditSheet
        visible={photoSheet}
        onClose={() => setPhotoSheet(false)}
        hasPhoto={!!profile?.photoUrl}
        onToast={toast.show}
      />
      <Toast
        message={toast.message}
        tone={toast.tone}
        id={toast.id}
        bottom={insets.bottom + 96}
        onHide={toast.hide}
      />
    </View>
  );
}

function FieldLabel({ icon, text }: { icon: IconName; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fieldLabel}>
      <Icon name={icon} color={colors.textSecondary} size={16} />
      <Text style={[styles.fieldLabelText, { color: colors.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  skip: { minHeight: 44, minWidth: 44, paddingHorizontal: spacing.sm, justifyContent: 'center' },
  skipText: { fontSize: 16, fontWeight: typography.weight.bold },
  welcome: { fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: spacing.md },
  content: { padding: spacing.lg, gap: spacing.md },
  top: {
    borderRadius: radius.lg + 2,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  avatar: {
    width: 66,
    height: 66,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarPhoto: { width: '100%', height: '100%' },
  editBadge: {
    position: 'absolute',
    bottom: -2,
    end: -2,
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    boxShadow: '0 3px 8px rgba(94, 14, 38, 0.25)',
  },
  initials: { fontSize: 24, fontWeight: typography.weight.heavy },
  topText: { flex: 1, gap: 8 },
  pctRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  pct: { fontSize: 26, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  pctLabel: { fontSize: 13, fontWeight: typography.weight.bold },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  agePill: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  ageText: { fontSize: 13, fontWeight: typography.weight.heavy },
  fieldLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: -4 },
  fieldLabelText: { fontSize: 13, fontWeight: typography.weight.bold },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  level: {
    width: '48.5%',
    minHeight: 72,
    borderRadius: radius.md + 4,
    borderWidth: 1.5,
    padding: 12,
    gap: 8,
    justifyContent: 'space-between',
  },
  levelText: { fontSize: 14, fontWeight: typography.weight.heavy, textAlign: 'left' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    height: 40,
    paddingStart: 10,
    paddingEnd: 14,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipText: { fontSize: 14, fontWeight: typography.weight.heavy },
  saveBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: 4 },
  option: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionText: { fontSize: 16, fontWeight: typography.weight.bold },
});

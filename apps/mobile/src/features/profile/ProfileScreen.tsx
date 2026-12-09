import { radius, spacing, typography } from '@cgb/ui-tokens';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { qatarToday } from '../../shared/dates';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { initialsOf } from '../../shared/navigation/SideDrawer';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { ProgressRing } from '../../shared/ui/ProgressRing';
import { Toast, useToast } from '../../shared/ui/Toast';
import { lastQatarDays } from '../activity/qatarDay';
import { useActivity } from '../activity/useActivity';
import { badgesActions, useBadgesState } from '../badges/data/badgesStore';
import { MedalArt } from '../badges/ui/MedalArt';
import { WeekBars } from '../home/WeekBars';
import { useCurrentEmployee } from '../identity/currentEmployee';
import { ageOn, bmiOf, completion, GOAL_MAX, GOAL_MIN, GOAL_STEP } from './data';
import { profileActions, useProfileState } from './data/profileStore';
import { Row, Section, Stepper, Toggle } from './ui/controls';
import { activityBars, BmiGauge, interestIcons, LevelBars } from './ui/health';
import { AccountSheets, type AccountSheet } from './ui/AccountSheets';
import { PhotoEditSheet } from './ui/PhotoEditSheet';
import { Bone, BoneCard, Skeleton } from '../../shared/ui/Skeleton';
import { ErrorState } from '../../shared/ui/ErrorState';
import { tourRef, tourScrollRef } from '../tour/tourStore';

export function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const employee = useCurrentEmployee();
  const { profile, status } = useProfileState();
  const { badges } = useBadgesState();
  const { days } = useActivity(employee.id);
  const toast = useToast();
  // A failed save rolls the control back; say so instead of flipping back silently.
  const saveSetting = async <K extends 'dailyGoal' | 'hideSteps'>(
    key: K,
    value: Parameters<typeof profileActions.setSetting<K>>[1],
  ) => {
    if (!(await profileActions.setSetting(key, value))) toast.show(t('common.saveFailed'), 'error');
  };
  // Settings links here with ?sheet=password|devices|signOut to open that sheet straight away.
  const { sheet: asked } = useLocalSearchParams<{ sheet?: string }>();
  const [sheet, setSheet] = useState<AccountSheet | null>(() =>
    asked === 'password' || asked === 'devices' || asked === 'signOut' ? asked : null,
  );
  const [photoSheet, setPhotoSheet] = useState(false);

  useEffect(() => {
    void profileActions.load();
    void badgesActions.load();
  }, []);

  const format = (n: number) => n.toLocaleString(i18n.language);
  const week = useMemo(
    () => (days.length ? days : lastQatarDays(7).map((d) => ({ date: d.date, steps: 0 }))),
    [days],
  );
  const recent = badges
    .filter((b) => b.status !== 'locked' && b.earnedOn)
    .sort((a, b) => (b.earnedOn ?? '').localeCompare(a.earnedOn ?? ''))
    .slice(0, 4);

  const header = (
    <ScreenHeader
      title={t('features.profile')}
      end={
        <PressableScale
          onPress={() => router.push('/profile/edit')}
          accessibilityRole="button"
          accessibilityLabel={t('profile.edit')}
          style={[styles.headerButton, { backgroundColor: colors.surfaceMuted }]}
        >
          <Icon name="pencil" color={colors.primary} size={20} />
        </PressableScale>
      }
    />
  );

  if (!profile) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <View style={styles.skeletonWrap}>
          {status === 'error' ? null : <ProfileSkeleton />}
          {status === 'error' ? (
            <ErrorState
              message={t('profile.loadError')}
              onRetry={() => void profileActions.load(true)}
            />
          ) : null}
        </View>
      </View>
    );
  }

  const { details, settings, stats } = profile;
  const done = completion(details);
  const age = ageOn(details.dateOfBirth, qatarToday());
  const bmi = bmiOf(details.heightCm, details.weightKg);
  const goal = settings.dailyGoal;
  const shadow = scheme === 'dark' ? undefined : '0 6px 20px rgba(94, 14, 38, 0.08)';

  const statTiles: { icon: IconName; value: string; label: string; onPress?: () => void }[] = [
    {
      icon: 'footprints',
      value: compact(stats.totalSteps, i18n.language),
      label: t('profile.stats.steps'),
    },
    {
      icon: 'flame',
      value: format(stats.bestStreak),
      label: t('profile.stats.streak'),
      onPress: () => router.navigate('/history'),
    },
    {
      icon: 'trophy',
      value: settings.hideSteps || stats.rank === null ? '—' : `#${format(stats.rank)}`,
      label: t('profile.stats.rank'),
      onPress: () => router.navigate('/rankings'),
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {header}
      <ScrollView
        ref={tourScrollRef('profile')}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Identity */}
        <View
          ref={tourRef('profile.identity')}
          collapsable={false}
          style={[styles.identity, { backgroundColor: colors.surface, boxShadow: shadow }]}
        >
          <View>
            <ProgressRing
              size={96}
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
            <View style={[styles.pctTag, { backgroundColor: colors.coin }]}>
              <Text style={styles.pctText}>{`${Math.round(done.share * 100)}%`}</Text>
            </View>
            <PressableScale
              onPress={() => setPhotoSheet(true)}
              accessibilityRole="button"
              accessibilityLabel={t('profile.photo.change')}
              hitSlop={8}
              pressedScale={0.9}
              style={[
                styles.cameraBadge,
                { backgroundColor: colors.primary, borderColor: colors.surface },
              ]}
            >
              <Icon name="camera" size={15} color="#FFFFFF" strokeWidth={2.2} />
            </PressableScale>
          </View>
          <View style={styles.identityText}>
            <Text
              style={[styles.name, { color: colors.textPrimary }]}
              numberOfLines={2}
              accessibilityRole="header"
            >
              {employee.fullName}
            </Text>
            <View style={styles.metaRow}>
              <Icon name="building" color={colors.textSecondary} size={14} />
              <Text
                style={[styles.meta, { color: colors.textSecondary }]}
                numberOfLines={2}
                ellipsizeMode="tail"
              >
                {employee.departmentName}
              </Text>
            </View>
            <View style={[styles.idChip, { backgroundColor: colors.background }]}>
              <Icon name="idCard" color={colors.primary} size={14} />
              <Text style={[styles.idText, { color: colors.textPrimary }]}>
                {employee.employeeId}
              </Text>
            </View>
          </View>
        </View>

        {/* Stats */}
        <View ref={tourRef('profile.stats')} collapsable={false} style={styles.stats}>
          {statTiles.map((tile) => (
            <PressableScale
              key={tile.label}
              onPress={tile.onPress}
              disabled={!tile.onPress}
              accessibilityRole={tile.onPress ? 'button' : undefined}
              accessibilityLabel={`${tile.label}: ${tile.value}`}
              style={[styles.stat, { backgroundColor: colors.surface, boxShadow: shadow }]}
            >
              <Icon name={tile.icon} color={colors.primary} size={18} />
              <Text style={[styles.statValue, { color: colors.textPrimary }]} numberOfLines={1}>
                {tile.value}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                {tile.label}
              </Text>
            </PressableScale>
          ))}
        </View>

        <Section>
          <WeekBars days={week} goal={goal} />
        </Section>

        {recent.length ? (
          <Section
            title={t('features.badges')}
            aside={
              <PressableScale
                onPress={() => router.navigate('/badges')}
                accessibilityRole="button"
                accessibilityLabel={t('features.badges')}
                style={styles.asideButton}
              >
                <Icon name="chevron" color={colors.primary} size={18} />
              </PressableScale>
            }
          >
            <View style={styles.badges}>
              {recent.map((b) => (
                <PressableScale
                  key={b.id}
                  onPress={() => router.navigate('/badges')}
                  accessibilityRole="button"
                  accessibilityLabel={t(`badges.items.${b.id}.name`)}
                  style={styles.badge}
                >
                  <MedalArt
                    category={b.category}
                    tier={b.tier}
                    icon={b.icon}
                    locked={false}
                    size={56}
                  />
                </PressableScale>
              ))}
            </View>
          </Section>
        ) : null}

        <Section title={t('profile.goal')}>
          <Stepper
            value={format(goal)}
            unit={t('home.pill.steps')}
            onMinus={() => void saveSetting('dailyGoal', Math.max(goal - GOAL_STEP, GOAL_MIN))}
            onPlus={() => void saveSetting('dailyGoal', Math.min(goal + GOAL_STEP, GOAL_MAX))}
            canMinus={goal > GOAL_MIN}
            canPlus={goal < GOAL_MAX}
            minusLabel={t('profile.goalLess')}
            plusLabel={t('profile.goalMore')}
          />
        </Section>

        <Section
          title={t('profile.health')}
          aside={
            <View style={styles.private}>
              <Icon name="lock" color={colors.textSecondary} size={13} strokeWidth={2.4} />
              <Text style={[styles.privateText, { color: colors.textSecondary }]}>
                {t('profile.onlyYou')}
              </Text>
            </View>
          }
        >
          <View style={styles.tiles}>
            <HealthTile
              icon="cake"
              value={age === null ? '—' : format(age)}
              unit={t('profile.units.years')}
              label={t('profile.fields.age')}
            />
            <HealthTile
              icon="ruler"
              value={details.heightCm ? format(details.heightCm) : '—'}
              unit={t('profile.units.cm')}
              label={t('profile.fields.height')}
            />
            <HealthTile
              icon="scale"
              value={details.weightKg ? format(details.weightKg) : '—'}
              unit={t('profile.units.kg')}
              label={t('profile.fields.weight')}
            />
          </View>
          <BmiGauge bmi={bmi} />
          <View style={styles.tiles}>
            <View style={[styles.infoTile, { backgroundColor: colors.background }]}>
              <LevelBars
                level={details.activity ? activityBars[details.activity] : 0}
                color={colors.primary}
                muted={colors.surfaceMuted}
              />
              <Text style={[styles.infoValue, { color: colors.textPrimary }]} numberOfLines={1}>
                {details.activity ? t(`profile.activity.${details.activity}`) : '—'}
              </Text>
            </View>
            <View style={[styles.infoTile, { backgroundColor: colors.background }]}>
              <Icon name="user" color={colors.primary} size={18} />
              <Text style={[styles.infoValue, { color: colors.textPrimary }]} numberOfLines={1}>
                {details.gender ? t(`profile.gender.${details.gender}`) : '—'}
              </Text>
            </View>
          </View>
        </Section>

        <Section title={t('profile.interests')}>
          {details.interests.length ? (
            <View style={styles.chips}>
              {details.interests.map((id) => (
                <View key={id} style={[styles.chip, { backgroundColor: colors.primaryMuted }]}>
                  <Icon name={interestIcons[id]} color={colors.primary} size={16} />
                  <Text style={[styles.chipText, { color: colors.primary }]}>
                    {t(`profile.interestNames.${id}`)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <PressableScale
              onPress={() => router.push('/profile/edit')}
              accessibilityRole="button"
              style={[styles.addChip, { borderColor: colors.border }]}
            >
              <Icon name="plus" color={colors.primary} size={16} />
              <Text style={[styles.chipText, { color: colors.primary }]}>
                {t('profile.addInterests')}
              </Text>
            </PressableScale>
          )}
        </Section>

        <Section>
          <Row
            icon="eyeOff"
            label={t('profile.hideSteps')}
            end={
              <Toggle
                value={settings.hideSteps}
                label={t('profile.hideSteps')}
                onChange={(value) => {
                  void saveSetting('hideSteps', value);
                  toast.show(t(value ? 'profile.hiddenOn' : 'profile.hiddenOff'));
                }}
              />
            }
          />
        </Section>

        <Section>
          <Row icon="mail" label={t('auth.fields.workEmail')} value={employee.email} locked />
          <Row
            icon="key"
            label={t('profile.changePassword')}
            onPress={() => setSheet('password')}
          />
        </Section>

        <Section>
          <Row
            icon="logout"
            label={t('profile.signOut')}
            tone="danger"
            onPress={() => setSheet('signOut')}
          />
        </Section>
      </ScrollView>

      <PhotoEditSheet
        visible={photoSheet}
        onClose={() => setPhotoSheet(false)}
        hasPhoto={!!profile.photoUrl}
        onToast={toast.show}
      />
      <AccountSheets
        sheet={sheet}
        devices={profile.devices}
        onClose={() => setSheet(null)}
        onToast={toast.show}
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

function HealthTile({
  icon,
  value,
  unit,
  label,
}: {
  icon: IconName;
  value: string;
  unit: string;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.healthTile, { backgroundColor: colors.background }]}
      accessible
      accessibilityLabel={`${label}: ${value} ${unit}`}
    >
      <Icon name={icon} color={colors.primary} size={18} />
      <View style={styles.healthValueRow}>
        <Text style={[styles.healthValue, { color: colors.textPrimary }]}>{value}</Text>
        {value !== '—' ? (
          <Text style={[styles.healthUnit, { color: colors.textSecondary }]}>{unit}</Text>
        ) : null}
      </View>
      <Text style={[styles.healthLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

/** 1.3M, 84K: short enough for a stat tile. */
function compact(n: number, language: string): string {
  return new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 1 }).format(
    n,
  );
}

/** Profile while it loads: identity card, week, badges, then the health tiles. */
function ProfileSkeleton() {
  return (
    <Skeleton style={styles.skeletonWrap}>
      <BoneCard style={styles.skIdentity}>
        <Bone h={88} circle />
        <View style={styles.skLines}>
          <Bone w="70%" h={18} />
          <Bone w="45%" h={12} />
          <View style={styles.skChips}>
            <Bone w={64} h={26} r={13} />
            <Bone w={64} h={26} r={13} />
          </View>
        </View>
      </BoneCard>
      <BoneCard>
        <Bone w="35%" h={14} />
        <View style={styles.skBars}>
          {[0.5, 0.75, 0.4, 0.9, 0.6, 0.35, 0.7].map((v, i) => (
            <Bone key={i} w={20} h={Math.round(86 * v)} r={7} />
          ))}
        </View>
      </BoneCard>
      <BoneCard>
        <Bone w="30%" h={14} />
        <View style={styles.skMedals}>
          {[0, 1, 2, 3].map((i) => (
            <Bone key={i} h={56} circle />
          ))}
        </View>
      </BoneCard>
      <View style={styles.skTiles}>
        {[0, 1, 2].map((i) => (
          <BoneCard key={i} style={styles.skLines}>
            <Bone w={32} h={32} r={10} />
            <Bone w="70%" h={16} />
            <Bone w="45%" h={10} />
          </BoneCard>
        ))}
      </View>
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  headerButton: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonWrap: { padding: spacing.lg, gap: spacing.md },
  skIdentity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  skLines: { flex: 1, gap: 10 },
  skChips: { flexDirection: 'row', gap: 8 },
  skBars: {
    height: 90,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  skMedals: { flexDirection: 'row', gap: 14 },
  skTiles: { flexDirection: 'row', gap: spacing.sm },
  retry: { alignSelf: 'center', padding: spacing.md },
  identity: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  avatar: {
    width: 78,
    height: 78,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarPhoto: { width: '100%', height: '100%' },
  initials: { fontSize: 28, fontWeight: typography.weight.heavy },
  pctTag: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    paddingHorizontal: 8,
    height: 22,
    borderRadius: radius.pill,
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  pctText: { color: '#3A0818', fontSize: 11, fontWeight: typography.weight.heavy },
  cameraBadge: {
    position: 'absolute',
    top: 2,
    end: 0,
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 3px 8px rgba(94, 14, 38, 0.25)',
  },
  identityText: { flex: 1, minWidth: 0, gap: 4 },
  name: {
    fontSize: 22,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.3,
    textAlign: 'left',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  meta: { flexShrink: 1, fontSize: 14, fontWeight: typography.weight.semibold },
  idChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    marginTop: 4,
  },
  idText: { fontSize: 13, fontWeight: typography.weight.heavy, letterSpacing: 0.4 },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, borderRadius: radius.lg, padding: spacing.md, gap: 4 },
  statValue: {
    fontSize: 20,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  statLabel: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  asideButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  badges: { flexDirection: 'row', gap: spacing.md },
  badge: { alignItems: 'center' },
  private: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  privateText: { fontSize: 12, fontWeight: typography.weight.bold },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  healthTile: { flex: 1, borderRadius: radius.md + 4, padding: 12, gap: 6 },
  healthValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  healthValue: { fontSize: 20, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  healthUnit: { fontSize: 12, fontWeight: typography.weight.bold },
  healthLabel: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  infoTile: {
    flex: 1,
    borderRadius: radius.md + 4,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoValue: { flex: 1, fontSize: 14, fontWeight: typography.weight.heavy, textAlign: 'left' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    height: 36,
    paddingStart: 10,
    paddingEnd: 14,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipText: { fontSize: 13, fontWeight: typography.weight.heavy },
  addChip: {
    alignSelf: 'flex-start',
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});

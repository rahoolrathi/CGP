import { minTouchTarget, palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { UndoBar, type UndoNotice } from '../../shared/ui/UndoBar';
import { Toggle } from '../profile/ui/controls';
import {
  matchesFilter,
  notificationFilters,
  notificationPrefKeys,
  type AppNotification,
  type NotificationFilter,
  type NotificationPrefKey,
  type NotificationType,
} from './data';
import {
  notificationsActions,
  markNotificationsSeen,
  UNDO_MS,
  useNotificationsState,
} from './data/notificationsStore';
import { NotificationRow, type RowTone } from './ui/NotificationRow';
import { Bone, Skeleton } from '../../shared/ui/Skeleton';
import { ErrorState } from '../../shared/ui/ErrorState';
import { AnnouncementSheet, type AnnouncementView } from '../announcements/AnnouncementSheet';
import { announcementsActions } from '../announcements/data/announcementsStore';
import { tourRef } from '../tour/tourStore';
import { TourTarget } from '../tour/TourTarget';

const QATAR_OFFSET_MS = 3 * 60 * 60 * 1000;
const qatarDay = (ms: number) => new Date(ms + QATAR_OFFSET_MS).toISOString().slice(0, 10);

const TYPE_ICON: Record<NotificationType, IconName> = {
  kudos: 'heart',
  kudosReaction: 'clap',
  badge: 'award',
  challengeRank: 'trophy',
  challengeNew: 'flag',
  rankUp: 'trophy',
  water: 'droplet',
  streak: 'flame',
  announcement: 'megaphone',
};

const FILTER_ICON: Record<NotificationFilter, IconName> = {
  all: 'bell',
  kudos: 'heart',
  badges: 'award',
  challenges: 'flag',
  reminders: 'clock',
};

const PREF_ICON: Record<NotificationPrefKey, IconName> = {
  kudos: 'heart',
  badges: 'award',
  challenges: 'flag',
  goal: 'footprints',
  water: 'droplet',
  news: 'megaphone',
  quietHours: 'moon',
};

/** Prefs that show a small second line (time or rule). */
const PREF_HINT: ReadonlySet<NotificationPrefKey> = new Set(['goal', 'water', 'quietHours']);

/** Where tapping a notification goes. Ids are checked again by each route. */
function destination(n: AppNotification): Href | null {
  switch (n.type) {
    case 'kudos':
    case 'kudosReaction':
      return n.targetId ? { pathname: '/kudos/[id]', params: { id: n.targetId } } : '/kudos';
    case 'badge':
      return '/badges';
    case 'challengeRank':
    case 'challengeNew':
      return n.targetId
        ? { pathname: '/challenges/[id]', params: { id: n.targetId } }
        : '/challenges';
    case 'rankUp':
      return '/rankings';
    case 'water':
      return '/water';
    case 'streak':
      return '/history';
    case 'announcement':
      return null;
  }
}

/** The announcement as it was sent, from the notification's own copy of the text. */
function announcementFrom(n: AppNotification): AnnouncementView {
  const text = (key: string) => {
    const value = n.params[key];
    return typeof value === 'string' ? value : '';
  };
  return {
    titleEn: text('titleEn'),
    titleAr: text('titleAr'),
    bodyEn: text('bodyEn'),
    bodyAr: text('bodyAr'),
    publishedAt: n.createdAt,
  };
}

export function NotificationsScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const insets = useSafeAreaInsets();
  const { items, status, filter, prefs } = useNotificationsState();
  // Settings opens this screen with ?prefs=1 to go straight to notification settings;
  // a tapped announcement push opens it with ?announcement=<id>.
  const params = useLocalSearchParams<{ prefs?: string; announcement?: string }>();
  const [prefsOpen, setPrefsOpen] = useState(params.prefs === '1');
  const [notice, setNotice] = useState<UndoNotice | null>(null);
  const [announcement, setAnnouncement] = useState<AnnouncementView | null>(null);
  const show = useCallback((text: string, undo?: () => void) => {
    setNotice({ text, undo, key: Date.now() });
  }, []);

  // Opening the list clears the bell's badge, also for items that arrive while it is open.
  useEffect(() => {
    markNotificationsSeen();
  }, [items]);

  useEffect(() => {
    void notificationsActions.load(true);
  }, []);

  const tones = useMemo<Record<NotificationType, RowTone>>(() => {
    const maroon = { tint: colors.primaryMuted, ink: colors.primary };
    const gold = { tint: colors.coinMuted, ink: dark ? colors.coin : palette.gold700 };
    const neutral = { tint: colors.surfaceMuted, ink: colors.textPrimary };
    return {
      kudos: maroon,
      kudosReaction: maroon,
      badge: gold,
      challengeRank: gold,
      challengeNew: maroon,
      rankUp: neutral,
      water: { tint: dark ? colors.surfaceMuted : palette.water100, ink: palette.water500 },
      streak: { tint: dark ? colors.surfaceMuted : '#FDEBD8', ink: '#B4500A' },
      announcement: { tint: dark ? colors.surfaceMuted : '#E3F1E8', ink: colors.success },
    };
  }, [colors, dark]);

  const format = useCallback(
    (value: string | number) => (typeof value === 'number' ? value.toLocaleString(lang) : value),
    [lang],
  );

  /** Builds the localized title and body; numbers are formatted, badge ids become names. */
  const texts = useCallback(
    (n: AppNotification) => {
      const params: Record<string, string> = {};
      for (const [key, value] of Object.entries(n.params)) params[key] = format(value);
      if (n.type === 'badge' && typeof n.params.badgeId === 'string') {
        const key = `badges.items.${n.params.badgeId}.name`;
        params.badge = i18n.exists(key) ? t(key) : '';
      }
      if (n.type === 'announcement') {
        const ar = lang.startsWith('ar');
        return {
          title: (ar ? params.titleAr : params.titleEn) ?? params.title ?? '',
          body: (ar ? params.bodyAr : params.bodyEn) ?? params.body ?? '',
        };
      }
      const bodyKey = `notifications.types.${n.type}.body`;
      return {
        title: t(`notifications.types.${n.type}.title`, params),
        body: i18n.exists(bodyKey) ? t(bodyKey, params) : '',
      };
    },
    [format, i18n, lang, t],
  );

  // Fixed when the screen opens, so the groups do not shift while it is on screen.
  const [now] = useState(() => Date.now());
  const today = qatarDay(now);
  const yesterday = qatarDay(now - 86_400_000);
  const time = (iso: string) => {
    const ms = Date.parse(iso);
    const day = qatarDay(ms);
    const options: Intl.DateTimeFormatOptions =
      day === today || day === yesterday
        ? { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }
        : { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' };
    return new Intl.DateTimeFormat(lang, options).format(new Date(ms + QATAR_OFFSET_MS));
  };

  const shown = items.filter((n) => matchesFilter(n.type, filter));
  const groups = (['today', 'yesterday', 'earlier'] as const)
    .map((key) => ({
      key,
      items: shown.filter((n) => {
        const day = qatarDay(Date.parse(n.createdAt));
        return key === 'today'
          ? day === today
          : key === 'yesterday'
            ? day === yesterday
            : day < yesterday;
      }),
    }))
    .filter((g) => g.items.length > 0);
  const unread = items.filter((n) => !n.read).length;
  const unreadIn = (f: NotificationFilter) =>
    items.filter((n) => !n.read && matchesFilter(n.type, f)).length;

  const open = (n: AppNotification) => {
    if (!n.read) void notificationsActions.markRead([n.id]);
    if (n.type === 'announcement') {
      setAnnouncement(announcementFrom(n));
      if (n.targetId) void announcementsActions.markRead(n.targetId);
      return;
    }
    const to = destination(n);
    if (to) router.push(to);
  };

  // Opens the announcement a push was tapped for, once its notification has loaded.
  const [pushed, setPushed] = useState(params.announcement);
  const [fromPush, setFromPush] = useState<AppNotification | null>(null);
  const pushedItem = pushed
    ? items.find((x) => x.type === 'announcement' && x.targetId === pushed)
    : undefined;
  if (pushedItem) {
    setPushed(undefined);
    setFromPush(pushedItem);
    setAnnouncement(announcementFrom(pushedItem));
  }
  useEffect(() => {
    if (!fromPush) return;
    if (!fromPush.read) void notificationsActions.markRead([fromPush.id]);
    if (fromPush.targetId) void announcementsActions.markRead(fromPush.targetId);
  }, [fromPush]);

  const remove = (n: AppNotification) => {
    notificationsActions.remove(n.id);
    show(t('notifications.removed'), () => {
      notificationsActions.undoRemove();
      setNotice(null);
    });
  };

  useEffect(() => {
    if (prefsOpen && !prefs) void notificationsActions.loadPrefs();
  }, [prefsOpen, prefs]);

  const openPrefs = () => {
    setPrefsOpen(true);
    if (!prefs) void notificationsActions.loadPrefs();
  };

  const headerButton = [styles.headerButton, { backgroundColor: colors.surfaceMuted }];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={t('notifications.title')}
        end={
          <View style={styles.headerEnd}>
            <PressableScale
              onPress={() => {
                if (!unread) return;
                void notificationsActions.markRead();
                show(t('notifications.allRead'));
              }}
              disabled={!unread}
              accessibilityRole="button"
              accessibilityLabel={t('notifications.markAll')}
              accessibilityState={{ disabled: !unread }}
              style={[headerButton, !unread && styles.disabled]}
            >
              <Icon name="checkAll" color={colors.primary} size={21} strokeWidth={2.3} />
            </PressableScale>
            <PressableScale
              ref={tourRef('notifications.settings')}
              onPress={openPrefs}
              accessibilityRole="button"
              accessibilityLabel={t('notifications.settings')}
              style={headerButton}
            >
              <Icon name="sliders" color={colors.primary} size={20} />
            </PressableScale>
          </View>
        }
      />

      <TourTarget id="notifications.filters">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
          style={styles.filterBar}
          accessibilityRole="tablist"
        >
          {notificationFilters.map((f) => {
            const on = filter === f;
            const count = f === 'all' ? 0 : unreadIn(f);
            return (
              <PressableScale
                key={f}
                onPress={() => notificationsActions.setFilter(f)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={
                  count
                    ? `${t(`notifications.filters.${f}`)}, ${t('notifications.unreadCount', { count })}`
                    : t(`notifications.filters.${f}`)
                }
                style={[
                  styles.chip,
                  {
                    backgroundColor: on ? colors.primary : colors.surface,
                    borderColor: on ? colors.primary : colors.border,
                  },
                ]}
              >
                <Icon
                  name={FILTER_ICON[f]}
                  color={on ? colors.onPrimary : colors.textSecondary}
                  size={16}
                  strokeWidth={2.3}
                />
                <Text
                  style={[styles.chipText, { color: on ? colors.onPrimary : colors.textPrimary }]}
                >
                  {t(`notifications.filters.${f}`)}
                </Text>
                {count > 0 && (
                  <View
                    style={[
                      styles.chipCount,
                      { backgroundColor: on ? colors.onPrimary : colors.primary },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipCountText,
                        { color: on ? colors.primary : colors.onPrimary },
                      ]}
                    >
                      {count.toLocaleString(lang)}
                    </Text>
                  </View>
                )}
              </PressableScale>
            );
          })}
        </ScrollView>
      </TourTarget>

      {status === 'loading' ? (
        <Skeleton style={styles.list}>
          {[3, 2].map((rows, g) => (
            <View key={g} style={styles.group}>
              <Bone w={84} h={12} style={styles.skGroupTitle} />
              <View
                style={[
                  styles.groupCard,
                  { backgroundColor: colors.surface },
                  !dark && styles.shadow,
                ]}
              >
                {Array.from({ length: rows }, (_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.skRow,
                      i > 0 && {
                        borderTopColor: colors.border,
                        borderTopWidth: StyleSheet.hairlineWidth,
                      },
                    ]}
                  >
                    <Bone w={44} h={44} r={14} />
                    <View style={styles.skText}>
                      <Bone w="72%" h={13} />
                      <Bone w="90%" h={11} />
                      <Bone w={56} h={10} />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </Skeleton>
      ) : status === 'error' ? (
        <ErrorState
          message={t('notifications.loadError')}
          onRetry={() => void notificationsActions.load(true)}
        />
      ) : groups.length === 0 ? (
        <View style={styles.center}>
          <View style={[styles.emptyArt, { backgroundColor: colors.primaryMuted }]}>
            <Icon name="bell" color={colors.primary} size={44} strokeWidth={1.9} />
            <View
              style={[
                styles.emptyTick,
                { backgroundColor: colors.success, borderColor: colors.background },
              ]}
            >
              <Icon name="check" color={palette.neutral0} size={13} strokeWidth={3.4} />
            </View>
          </View>
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            {t('notifications.empty')}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          {groups.map((group) => (
            <View key={group.key} style={styles.group}>
              <Text
                style={[styles.groupTitle, { color: colors.textSecondary }]}
                accessibilityRole="header"
              >
                {t(`notifications.groups.${group.key}`)}
              </Text>
              <View
                style={[
                  styles.groupCard,
                  { backgroundColor: colors.surface },
                  !dark && styles.shadow,
                ]}
              >
                {group.items.map((n, index) => {
                  const { title, body } = texts(n);
                  return (
                    <NotificationRow
                      key={n.id}
                      first={index === 0}
                      title={title}
                      body={body}
                      time={time(n.createdAt)}
                      unread={!n.read}
                      icon={TYPE_ICON[n.type]}
                      tone={tones[n.type]}
                      initials={n.actorInitials}
                      coins={n.coins}
                      action={
                        n.type === 'kudos' && n.actorId
                          ? {
                              label: t('notifications.thankBack'),
                              onPress: () => {
                                void notificationsActions.markRead([n.id]);
                                router.push({
                                  pathname: '/kudos/new',
                                  params: { to: n.actorId ?? '' },
                                });
                              },
                            }
                          : null
                      }
                      onPress={() => open(n)}
                      onRemove={() => remove(n)}
                    />
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <BottomSheet
        visible={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        title={t('notifications.prefsTitle')}
      >
        {prefs ? (
          <ScrollView contentContainerStyle={styles.prefs} bounces={false}>
            {notificationPrefKeys.map((key, index) => (
              <View
                key={key}
                style={[
                  styles.prefRow,
                  index > 0 && {
                    borderTopColor: colors.border,
                    borderTopWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <View style={[styles.prefIcon, { backgroundColor: colors.primaryMuted }]}>
                  <Icon name={PREF_ICON[key]} color={colors.primary} size={19} />
                </View>
                <View style={styles.prefText}>
                  <Text style={[styles.prefLabel, { color: colors.textPrimary }]}>
                    {t(`notifications.prefs.${key}`)}
                  </Text>
                  {PREF_HINT.has(key) && (
                    <Text style={[styles.prefHint, { color: colors.textSecondary }]}>
                      {t(`notifications.prefHints.${key}`)}
                    </Text>
                  )}
                </View>
                <Toggle
                  value={prefs[key]}
                  label={t(`notifications.prefs.${key}`)}
                  onChange={(next) =>
                    void notificationsActions.setPref({ [key]: next }).then((ok) => {
                      if (!ok) show(t('notifications.saveError'));
                    })
                  }
                />
              </View>
            ))}
          </ScrollView>
        ) : (
          <Skeleton style={styles.prefs}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <View key={i} style={styles.prefRow}>
                <Bone w={38} h={38} r={12} />
                <Bone w="50%" h={13} style={styles.skGrow} />
                <Bone w={50} h={30} r={15} />
              </View>
            ))}
          </Skeleton>
        )}
      </BottomSheet>

      <AnnouncementSheet announcement={announcement} onClose={() => setAnnouncement(null)} />

      <UndoBar
        notice={notice}
        bottom={insets.bottom + 20}
        onHide={() => setNotice(null)}
        duration={UNDO_MS - 400}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerEnd: { flexDirection: 'row', gap: spacing.sm },
  headerButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  filterBar: { flexGrow: 0 },
  filters: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.sm },
  chip: {
    height: 40,
    paddingStart: 10,
    paddingEnd: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipText: { fontSize: 14, fontWeight: typography.weight.heavy },
  chipCount: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCountText: { fontSize: 11, fontWeight: typography.weight.heavy },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: spacing.lg },
  skGroupTitle: { marginHorizontal: 4 },
  skRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
  skText: { flex: 1, gap: 8 },
  skGrow: { flex: 1 },
  group: { gap: spacing.sm },
  groupTitle: {
    fontSize: 13,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    paddingHorizontal: 4,
    textAlign: 'left',
  },
  groupCard: { borderRadius: 22, overflow: 'hidden' },
  shadow: { boxShadow: '0 4px 14px rgba(94,14,38,0.05)' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  emptyArt: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTick: {
    position: 'absolute',
    end: 8,
    top: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: typography.weight.heavy },
  emptyText: { fontSize: 15, textAlign: 'center' },
  retry: {
    height: 48,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  retryText: { fontSize: 15, fontWeight: typography.weight.bold },
  prefs: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg },
  prefRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 14 },
  prefIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefText: { flex: 1, gap: 1 },
  prefLabel: { fontSize: 15, fontWeight: typography.weight.bold, textAlign: 'left' },
  prefHint: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
});

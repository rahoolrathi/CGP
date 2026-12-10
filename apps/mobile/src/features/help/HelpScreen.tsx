import { minTouchTarget, palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { appInfo } from '../../shared/appInfo';
import { newIdempotencyKey } from '../../shared/idempotency';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { BottomSheet } from '../../shared/ui/BottomSheet';
import { Icon, type IconName } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { UndoBar, type UndoNotice } from '../../shared/ui/UndoBar';
import { openHealthConnect } from '../activity/healthConnect';
import { useActivity } from '../activity/useActivity';
import { useCurrentEmployee } from '../identity/currentEmployee';
import { PrimaryButton } from '../auth/ui/PrimaryButton';
import { Toggle } from '../profile/ui/controls';
import {
  faqs,
  HelpError,
  helpRepository,
  helpTopics,
  REPORT_MAX_LENGTH,
  REPORT_MIN_LENGTH,
  reportCategories,
  type Faq,
  type HelpTopic,
  type ReportCategory,
} from './data';
import { Spinner } from '../../shared/ui/Spinner';
import { appConfig } from '../../shared/remoteConfig';

const TOPIC_ICON: Record<HelpTopic, IconName> = {
  sync: 'sync',
  healthConnect: 'activity',
  coins: 'coins',
  badges: 'award',
  privacy: 'shield',
  account: 'user',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function HelpScreen() {
  const supportEmail = appConfig().supportEmail;
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const insets = useSafeAreaInsets();
  const employee = useCurrentEmployee();
  const { health, sync, refresh, connect } = useActivity(employee.id);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [topic, setTopic] = useState<HelpTopic | null>(null);
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);
  const [votes, setVotes] = useState<Record<string, 'up' | 'down'>>({});
  const [reportOpen, setReportOpen] = useState(false);
  const [notice, setNotice] = useState<UndoNotice | null>(null);

  const q = query.trim().toLocaleLowerCase();
  const textOf = (f: Faq) => ({
    q: t(`help.faq.${f.id}.q`),
    a: t(`help.faq.${f.id}.a`),
  });
  const shown = faqs.filter((f) => {
    if (topic && f.topic !== topic) return false;
    if (!q) return true;
    const { q: question, a } = textOf(f);
    return `${question} ${a}`.toLocaleLowerCase().includes(q);
  });

  const follow = (f: Faq) => {
    if (f.link === 'healthConnect') {
      if (health === 'needsPermission') void connect();
      else if (health !== 'checking') openHealthConnect(health);
    } else if (f.link === 'badges') router.push('/badges');
    else if (f.link === 'privacy') router.push('/profile');
  };

  const status = healthStatus(health, sync);
  const statusInk =
    status === 'ok' ? colors.success : status === 'busy' ? colors.primary : colors.danger;
  const statusTint =
    status === 'ok'
      ? dark
        ? colors.surfaceMuted
        : '#E3F1E8'
      : status === 'busy'
        ? colors.primaryMuted
        : dark
          ? colors.surfaceMuted
          : '#FBE4E4';

  const card = [styles.card, { backgroundColor: colors.surface }, !dark && styles.shadow];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('help.title')} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.search,
            {
              backgroundColor: colors.surface,
              borderColor: focused ? colors.primary : colors.surface,
            },
            !dark && styles.shadow,
          ]}
        >
          <Icon name="search" color={colors.primary} size={20} strokeWidth={2.3} />
          <TextInput
            value={query}
            onChangeText={(text) => setQuery(text.slice(0, 80))}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={t('help.search')}
            placeholderTextColor={colors.textSecondary}
            accessibilityLabel={t('help.search')}
            returnKeyType="search"
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
          {query ? (
            <PressableScale
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel={t('help.clear')}
              style={[styles.clear, { backgroundColor: colors.surfaceMuted }]}
            >
              <Icon name="close" color={colors.textSecondary} size={14} strokeWidth={2.6} />
            </PressableScale>
          ) : null}
        </View>

        {!q && (
          <View style={[card, styles.status]}>
            <View style={[styles.statusIcon, { backgroundColor: statusTint }]}>
              <Icon name="activity" color={statusInk} size={22} strokeWidth={2.2} />
            </View>
            <View style={styles.statusText}>
              <Text style={[styles.statusTitle, { color: colors.textPrimary }]}>
                {t('help.healthConnect')}
              </Text>
              <View style={styles.statusLine}>
                <View style={[styles.statusDot, { backgroundColor: statusInk }]} />
                <Text style={[styles.statusLabel, { color: statusInk }]}>
                  {t(`help.status.${statusKey(health, sync)}`)}
                </Text>
              </View>
            </View>
            {health === 'ready' ? (
              <PressableScale
                onPress={() => void refresh()}
                disabled={sync === 'syncing'}
                accessibilityRole="button"
                accessibilityLabel={t('help.syncNow')}
                style={[styles.pill, { backgroundColor: colors.primaryMuted }]}
              >
                {sync === 'syncing' ? (
                  <Spinner color={colors.primary} size={16} />
                ) : (
                  <Icon name="sync" color={colors.primary} size={16} strokeWidth={2.5} />
                )}
                <Text style={[styles.pillText, { color: colors.primary }]}>{t('help.sync')}</Text>
              </PressableScale>
            ) : health !== 'checking' ? (
              <PressableScale
                onPress={() =>
                  health === 'needsPermission' ? void connect() : openHealthConnect(health)
                }
                accessibilityRole="button"
                style={[styles.pill, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.pillText, { color: colors.onPrimary }]}>{t('help.fix')}</Text>
              </PressableScale>
            ) : null}
          </View>
        )}

        {!q && (
          <View style={styles.topics}>
            {helpTopics.map((id) => {
              const on = topic === id;
              return (
                <PressableScale
                  key={id}
                  onPress={() => {
                    setTopic(on ? null : id);
                    setOpenId(null);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[
                    styles.topic,
                    {
                      backgroundColor: on
                        ? dark
                          ? colors.primaryMuted
                          : '#FBF5F7'
                        : colors.surface,
                      borderColor: on ? colors.primary : colors.surface,
                    },
                    !dark && !on && styles.shadow,
                  ]}
                >
                  <View style={[styles.topicIcon, { backgroundColor: colors.primaryMuted }]}>
                    <Icon
                      name={TOPIC_ICON[id]}
                      color={colors.primary}
                      size={21}
                      strokeWidth={2.1}
                    />
                  </View>
                  <Text style={[styles.topicText, { color: colors.textPrimary }]} numberOfLines={2}>
                    {t(`help.topics.${id}`)}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        )}

        <View style={styles.block}>
          <View style={styles.blockHead}>
            <Text
              style={[styles.blockTitle, { color: colors.textSecondary }]}
              accessibilityRole="header"
            >
              {q
                ? t('help.results', { count: shown.length })
                : topic
                  ? t(`help.topics.${topic}`)
                  : t('help.common')}
            </Text>
            {topic && !q ? (
              <PressableScale onPress={() => setTopic(null)} accessibilityRole="button" hitSlop={8}>
                <Text style={[styles.showAll, { color: colors.primary }]}>{t('help.showAll')}</Text>
              </PressableScale>
            ) : null}
          </View>
          <View style={card}>
            {shown.length === 0 ? (
              <View style={styles.none}>
                <Icon name="search" color={colors.textSecondary} size={30} />
                <Text style={[styles.noneText, { color: colors.textSecondary }]}>
                  {t('help.noResults')}
                </Text>
              </View>
            ) : (
              shown.map((f, index) => {
                const open = openId === f.id || (!!q && shown.length === 1);
                const { q: question, a } = textOf(f);
                const vote = votes[f.id];
                return (
                  <View
                    key={f.id}
                    style={
                      index > 0
                        ? {
                            borderTopColor: colors.border,
                            borderTopWidth: StyleSheet.hairlineWidth,
                          }
                        : undefined
                    }
                  >
                    <PressableScale
                      onPress={() => setOpenId(open ? null : f.id)}
                      pressedScale={0.99}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      style={styles.question}
                    >
                      <Text style={[styles.questionText, { color: colors.textPrimary }]}>
                        {question}
                      </Text>
                      <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
                        <Icon name="chevron" color={colors.primary} size={18} strokeWidth={2.5} />
                      </View>
                    </PressableScale>
                    {open && (
                      <View style={styles.answer}>
                        <Text style={[styles.answerText, { color: colors.textSecondary }]}>
                          {a}
                        </Text>
                        <View style={styles.answerFoot}>
                          {f.link ? (
                            <PressableScale
                              onPress={() => follow(f)}
                              accessibilityRole="button"
                              style={[styles.link, { backgroundColor: colors.primaryMuted }]}
                            >
                              <Text style={[styles.linkText, { color: colors.primary }]}>
                                {t(`help.links.${f.link}`)}
                              </Text>
                              <Icon
                                name="arrowRight"
                                color={colors.primary}
                                size={14}
                                strokeWidth={2.6}
                              />
                            </PressableScale>
                          ) : null}
                          <View style={styles.spacer} />
                          {(['up', 'down'] as const).map((v) => {
                            const on = vote === v;
                            const ink = on
                              ? v === 'up'
                                ? colors.success
                                : colors.primary
                              : colors.textSecondary;
                            return (
                              <PressableScale
                                key={v}
                                onPress={() => setVotes((all) => ({ ...all, [f.id]: v }))}
                                accessibilityRole="button"
                                accessibilityLabel={t(
                                  v === 'up' ? 'help.helpful' : 'help.notHelpful',
                                )}
                                accessibilityState={{ selected: on }}
                                style={[
                                  styles.vote,
                                  {
                                    backgroundColor: on
                                      ? v === 'up'
                                        ? dark
                                          ? colors.surfaceMuted
                                          : '#E3F1E8'
                                        : colors.primaryMuted
                                      : colors.background,
                                  },
                                ]}
                              >
                                <Icon
                                  name={v === 'up' ? 'thumbsUp' : 'thumbsDown'}
                                  color={ink}
                                  size={16}
                                  strokeWidth={2.3}
                                />
                              </PressableScale>
                            );
                          })}
                        </View>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        </View>

        <View style={styles.block}>
          <Text
            style={[styles.blockTitle, { color: colors.textSecondary }]}
            accessibilityRole="header"
          >
            {t('help.stuck')}
          </Text>
          <View style={styles.contact}>
            {EMAIL_PATTERN.test(supportEmail) ? (
              <PressableScale
                onPress={() => void Linking.openURL(`mailto:${supportEmail}`)}
                accessibilityRole="button"
                style={[card, styles.contactCard]}
              >
                <View style={[styles.contactIcon, { backgroundColor: colors.primaryMuted }]}>
                  <Icon name="mail" color={colors.primary} size={20} />
                </View>
                <Text style={[styles.contactText, { color: colors.textPrimary }]}>
                  {t('help.email')}
                </Text>
              </PressableScale>
            ) : null}
            <PressableScale
              onPress={() => setReportOpen(true)}
              accessibilityRole="button"
              style={[styles.contactCard, styles.reportCard, { backgroundColor: colors.primary }]}
            >
              <View style={[styles.contactIcon, styles.reportIcon]}>
                <Icon name="bug" color={palette.gold300} size={20} />
              </View>
              <Text style={[styles.contactText, { color: colors.onPrimary }]}>
                {t('help.report')}
              </Text>
              <Icon name="chevron" color={colors.onPrimary} size={18} strokeWidth={2.4} />
            </PressableScale>
          </View>
        </View>
      </ScrollView>

      <ReportSheet
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        onError={(text) => setNotice({ text, key: Date.now() })}
      />
      <UndoBar notice={notice} bottom={insets.bottom + 20} onHide={() => setNotice(null)} />
    </View>
  );
}

type Health = ReturnType<typeof useActivity>['health'];
type Sync = ReturnType<typeof useActivity>['sync'];

function healthStatus(health: Health, sync: Sync): 'ok' | 'busy' | 'bad' {
  if (health === 'checking' || sync === 'syncing') return 'busy';
  if (health !== 'ready' || sync === 'offline') return 'bad';
  return 'ok';
}

function statusKey(health: Health, sync: Sync) {
  if (health === 'checking') return 'checking';
  if (health === 'needsPermission') return 'notConnected';
  if (health !== 'ready') return 'notInstalled';
  if (sync === 'syncing') return 'syncing';
  if (sync === 'offline') return 'offline';
  return 'connected';
}

/** Category, description and an opt-in for device details; shows the ticket when sent. */
function ReportSheet({
  visible,
  onClose,
  onError,
}: {
  visible: boolean;
  onClose: () => void;
  onError: (text: string) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [category, setCategory] = useState<ReportCategory>('steps');
  const [message, setMessage] = useState('');
  const [device, setDevice] = useState(true);
  const [sending, setSending] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  // One key per report, so a retry after a dropped connection is not filed twice.
  const key = useRef(newIdempotencyKey());

  const canSend = message.trim().length >= REPORT_MIN_LENGTH && !sending;

  const close = () => {
    onClose();
    if (ticket) {
      setTicket(null);
      setMessage('');
      key.current = newIdempotencyKey();
    }
  };

  const send = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      const receipt = await helpRepository.report(
        {
          category,
          message: message.trim(),
          device: device ? { app: appInfo.version, build: appInfo.build, os: appInfo.os } : null,
        },
        key.current,
      );
      setTicket(receipt.ticket);
    } catch (error) {
      onError(
        t(
          error instanceof HelpError && error.code === 'tooMany'
            ? 'help.tooMany'
            : 'auth.errors.network',
        ),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={close} title={ticket ? undefined : t('help.report')}>
      {ticket ? (
        <View style={styles.sent}>
          <View style={[styles.sentIcon, { backgroundColor: colors.success }]}>
            <Icon name="check" color={palette.neutral0} size={32} strokeWidth={3} />
          </View>
          <Text
            style={[styles.sentTitle, { color: colors.textPrimary }]}
            accessibilityRole="header"
          >
            {t('help.sent')}
          </Text>
          <Text style={[styles.sentTicket, { color: colors.textSecondary }]}>
            {t('help.ticket', { ticket })}
          </Text>
          <View style={styles.full}>
            <PrimaryButton label={t('common.done')} onPress={close} />
          </View>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View style={styles.cats} accessibilityRole="radiogroup">
            {reportCategories.map((c) => {
              const on = category === c;
              return (
                <PressableScale
                  key={c}
                  onPress={() => setCategory(c)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[
                    styles.cat,
                    {
                      backgroundColor: on ? colors.primary : colors.surface,
                      borderColor: on ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.catText, { color: on ? colors.onPrimary : colors.textPrimary }]}
                  >
                    {t(`help.categories.${c}`)}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
          <View>
            <TextInput
              value={message}
              onChangeText={(text) => setMessage(text.slice(0, REPORT_MAX_LENGTH))}
              placeholder={t('help.whatHappened')}
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel={t('help.whatHappened')}
              multiline
              maxLength={REPORT_MAX_LENGTH}
              textAlignVertical="top"
              style={[
                styles.message,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            />
            <Text style={[styles.counter, { color: colors.textSecondary }]}>
              {`${message.length}/${REPORT_MAX_LENGTH}`}
            </Text>
          </View>
          <View style={styles.deviceRow}>
            <View style={styles.deviceText}>
              <Text style={[styles.deviceLabel, { color: colors.textPrimary }]}>
                {t('help.attachDevice')}
              </Text>
              <Text style={[styles.deviceHint, { color: colors.textSecondary }]}>
                {`${appInfo.version} (${appInfo.build}) · ${appInfo.os}`}
              </Text>
            </View>
            <Toggle value={device} onChange={setDevice} label={t('help.attachDevice')} />
          </View>
          <PrimaryButton
            label={t('help.send')}
            onPress={() => void send()}
            disabled={!canSend}
            busy={sending}
          />
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.lg },
  shadow: { boxShadow: '0 4px 14px rgba(94,14,38,0.05)' },
  card: { borderRadius: 22, overflow: 'hidden' },
  search: {
    height: 52,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingStart: 14,
    paddingEnd: 8,
  },
  searchInput: { flex: 1, fontSize: 16, fontWeight: typography.weight.semibold, textAlign: 'left' },
  clear: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  statusIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: { flex: 1, gap: 2 },
  statusTitle: { fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { fontSize: 13, fontWeight: typography.weight.semibold },
  pill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillText: { fontSize: 14, fontWeight: typography.weight.heavy },
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  topic: {
    flexBasis: '30%',
    flexGrow: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 8,
  },
  topicIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicText: {
    fontSize: 13,
    fontWeight: typography.weight.bold,
    textAlign: 'center',
    lineHeight: 16,
  },
  block: { gap: spacing.sm },
  blockHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  blockTitle: {
    fontSize: 13,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    paddingHorizontal: 4,
    textAlign: 'left',
  },
  showAll: { fontSize: 13, fontWeight: typography.weight.heavy, paddingHorizontal: 4 },
  none: { alignItems: 'center', gap: 8, paddingVertical: 28 },
  noneText: { fontSize: 15, fontWeight: typography.weight.bold },
  question: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingStart: 16,
    paddingEnd: 14,
  },
  questionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: typography.weight.bold,
    lineHeight: 20,
    textAlign: 'left',
  },
  answer: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  answerText: { fontSize: 14, lineHeight: 21, textAlign: 'left' },
  answerFoot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  link: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linkText: { fontSize: 13, fontWeight: typography.weight.heavy },
  spacer: { flex: 1 },
  vote: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  contact: { flexDirection: 'row', gap: 10 },
  contactCard: {
    flex: 1,
    minHeight: minTouchTarget + 20,
    borderRadius: 20,
    padding: 14,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  reportCard: { boxShadow: '0 8px 20px rgba(138,21,56,0.25)' },
  contactIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportIcon: { backgroundColor: 'rgba(255,255,255,0.16)' },
  contactText: { flex: 1, fontSize: 15, fontWeight: typography.weight.heavy, textAlign: 'left' },
  form: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md },
  cats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cat: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  catText: { fontSize: 14, fontWeight: typography.weight.bold },
  message: {
    height: 120,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    padding: 14,
    fontSize: 15,
    textAlign: 'left',
  },
  counter: {
    position: 'absolute',
    end: 12,
    bottom: 10,
    fontSize: 12,
    fontWeight: typography.weight.bold,
  },
  deviceRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 },
  deviceText: { flex: 1, gap: 1 },
  deviceLabel: { fontSize: 15, fontWeight: typography.weight.bold, textAlign: 'left' },
  deviceHint: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  sent: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  sentIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentTitle: { fontSize: 20, fontWeight: typography.weight.heavy },
  sentTicket: { fontSize: 14, fontWeight: typography.weight.semibold },
  full: { alignSelf: 'stretch', marginTop: spacing.sm },
});

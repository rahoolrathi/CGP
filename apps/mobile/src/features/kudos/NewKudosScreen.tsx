import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  BackHandler,
  Easing,
  I18nManager,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputSelectionChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { useReduceMotion } from '../../shared/useReduceMotion';
import { useCurrentEmployee } from '../identity/currentEmployee';
import {
  kudosRules,
  kudosValues,
  newIdempotencyKey,
  stickerIds,
  type Colleague,
  type KudosErrorCode,
  type KudosValue,
  type StickerId,
} from './data';
import { kudosActions, useKudosState } from './data/kudosStore';
import { Avatar, CoinIcon, firstName, stickers } from './ui/parts';
import { Toast, useToast } from '../../shared/ui/Toast';
import { useCoinBalance } from '../../shared/coins/coinBalance';

type CoinMode = 'split' | 'each';

/** Above this many recipients the chips collapse into an avatar stack. */
const CHIP_LIMIT = 3;
const SPLIT_TOTALS = [0, 10, 20, 30] as const;
const STEP = 5;
const MENTION = /@([A-Za-z؀-ۿ]*)$/;

/**
 * Full-screen composer. It grows out of the floating button (scale + fade from the
 * bottom corner) and shrinks back into it when closed. Reduce motion skips the animation.
 */
export function NewKudosScreen() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const me = useCurrentEmployee();
  const { directory, wallet } = useKudosState();
  const toast = useToast();
  const dark = scheme === 'dark';

  // Opened from another screen (e.g. Rankings) with a colleague already chosen.
  // Unknown or malformed ids are dropped below, when recipients are matched to the directory.
  const { to } = useLocalSearchParams<{ to?: string }>();
  const [toIds, setToIds] = useState<string[]>(() =>
    typeof to === 'string' && /^[\w-]{1,64}$/.test(to) ? [to] : [],
  );
  const [mode, setMode] = useState<CoinMode>('split');
  const [total, setTotal] = useState(0);
  const [per, setPer] = useState<Record<string, number>>({});
  const [value, setValue] = useState<KudosValue>('teamwork');
  const [message, setMessage] = useState('');
  const [cursor, setCursor] = useState(0);
  const [sticker, setSticker] = useState<StickerId | null>(null);
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('all');
  const [showAll, setShowAll] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // One key per compose session: a retried "Post" can never create the kudos twice.
  const [idempotencyKey] = useState(newIdempotencyKey);

  // ── Open / close animation ────────────────────────────────────────────────
  const [progress] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: reduceMotion ? 0 : 420,
      easing: Easing.bezier(0.2, 0, 0, 1),
      useNativeDriver: true,
    }).start();
  }, [progress, reduceMotion]);

  const close = useCallback(() => {
    Animated.timing(progress, {
      toValue: 0,
      duration: reduceMotion ? 0 : 260,
      easing: Easing.bezier(0.3, 0, 0.8, 0.15),
      useNativeDriver: true,
    }).start(() => (router.canGoBack() ? router.back() : router.replace('/kudos')));
  }, [progress, reduceMotion]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  useEffect(() => {
    if (!directory) void kudosActions.load();
  }, [directory]);

  // ── Derived data ──────────────────────────────────────────────────────────
  const colleagues = useMemo(
    () => (directory?.colleagues ?? []).filter((p) => p.id !== me.id),
    [directory, me.id],
  );
  const byId = useMemo(() => new Map(colleagues.map((p) => [p.id, p])), [colleagues]);
  const recipients = toIds.map((id) => byId.get(id)).filter((p): p is Colleague => !!p);
  const n = recipients.length;
  // The shared balance is the freshest (a badge or streak award elsewhere updates it at once).
  const balance = useCoinBalance(wallet?.balance ?? null) ?? 0;
  // You can give what today's cap allows, but never more than you have.
  const left = wallet ? Math.max(Math.min(wallet.dailyGiftCap - wallet.givenToday, balance), 0) : 0;

  const isSplit = mode === 'split' || n <= 1;
  const each = n ? Math.floor(total / n) : 0;
  const coinTotal = isSplit ? each * n : recipients.reduce((sum, p) => sum + (per[p.id] ?? 0), 0);
  const remainder = isSplit && n ? total - each * n : 0;

  const q = query.trim().toLowerCase();
  const visiblePeople = colleagues.filter(
    (p) =>
      (department === 'all' || p.departmentId === department) &&
      (!q || p.fullName.toLowerCase().includes(q)),
  );

  const mentionMatch = MENTION.exec(message.slice(0, cursor));
  const mentionResults = mentionMatch
    ? colleagues
        .filter((p) =>
          firstName(p.fullName)
            .toLowerCase()
            .startsWith((mentionMatch[1] ?? '').toLowerCase()),
        )
        .slice(0, 4)
    : [];

  const canPost = n > 0 && message.trim().length > 0 && !submitting;
  const error = (code: KudosErrorCode | 'needRecipient' | 'needMessage' | 'notEnough') =>
    toast.show(t(`kudos.errors.${code}`, { max: kudosRules.maxRecipients }), 'error');

  // ── Actions ───────────────────────────────────────────────────────────────
  const addRecipient = (id: string): boolean => {
    if (toIds.includes(id)) return true;
    if (toIds.length >= kudosRules.maxRecipients) {
      error('tooManyRecipients');
      return false;
    }
    setToIds([...toIds, id]);
    setPer((current) => ({ ...current, [id]: current[id] ?? 0 }));
    return true;
  };
  const removeRecipient = (id: string) => setToIds(toIds.filter((x) => x !== id));
  const toggleRecipient = (id: string) =>
    toIds.includes(id) ? removeRecipient(id) : addRecipient(id);

  const pickMention = (person: Colleague) => {
    if (!addRecipient(person.id)) return;
    const before = message.slice(0, cursor).replace(MENTION, `@${firstName(person.fullName)} `);
    const next = (before + message.slice(cursor)).slice(0, kudosRules.maxMessageLength);
    setMessage(next);
    setCursor(before.length);
  };

  const chooseMode = (next: CoinMode) => {
    if (next === mode) return;
    if (next === 'each') {
      setPer(Object.fromEntries(recipients.map((p) => [p.id, each])));
    } else {
      setTotal(Math.min(coinTotal, left));
    }
    setMode(next);
  };

  const step = (id: string, delta: number) => {
    if (delta > 0 && coinTotal + delta > left) {
      error('dailyCapReached');
      return;
    }
    setPer((current) => ({ ...current, [id]: Math.max(0, (current[id] ?? 0) + delta) }));
  };

  const submit = async () => {
    if (n === 0) return error('needRecipient');
    if (!message.trim()) return error('needMessage');
    if (coinTotal > left) return error('dailyCapReached');
    setSubmitting(true);
    const allocations = recipients.map((p) => ({
      colleagueId: p.id,
      coins: isSplit ? each : (per[p.id] ?? 0),
    }));
    const result = await kudosActions.createKudos(
      { recipientIds: toIds, value, message: message.trim(), sticker, allocations },
      idempotencyKey,
    );
    setSubmitting(false);
    if (result) return error(result);
    close();
  };

  // ── Layout ────────────────────────────────────────────────────────────────
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  const card = [
    styles.card,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: dark ? StyleSheet.hairlineWidth : 0,
      boxShadow: dark ? undefined : '0 4px 16px rgba(94, 14, 38, 0.06)',
    },
  ];
  const label = [styles.label, { color: colors.textSecondary }];
  const chipStyle = (on: boolean) => [
    styles.chip,
    on
      ? { backgroundColor: colors.primary, borderColor: colors.primary }
      : { backgroundColor: colors.surface, borderColor: colors.border },
  ];
  const chipText = (on: boolean) => [
    styles.chipText,
    { color: on ? colors.onPrimary : colors.textSecondary },
  ];
  const gold = dark ? colors.coin : '#5E4A0C';
  const goldSoft = dark ? colors.textSecondary : '#6B5612';
  const names = recipients.map((p) => firstName(p.fullName));
  const collapsed = n > CHIP_LIMIT && !showAll;

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: progress }]} />
      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.background,
            opacity: progress,
            transform: [{ scale }],
            transformOrigin: growOrigin,
          },
        ]}
      >
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                paddingTop: insets.top + spacing.sm,
                backgroundColor: colors.surface,
                borderBottomColor: colors.surfaceMuted,
              },
            ]}
          >
            <PressableScale
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={t('kudos.compose.close')}
              style={styles.iconButton}
            >
              <Icon name="close" color={colors.textPrimary} size={22} strokeWidth={2.2} />
            </PressableScale>
            <View style={styles.flex}>
              <Text
                style={[styles.title, { color: colors.textPrimary }]}
                accessibilityRole="header"
              >
                {t('kudos.compose.title')}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {t('kudos.compose.subtitle')}
              </Text>
            </View>
            <PressableScale
              onPress={() => void submit()}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canPost }}
              style={[
                styles.headerPost,
                { backgroundColor: colors.primary, opacity: canPost ? 1 : 0.45 },
              ]}
            >
              <Text style={[styles.headerPostText, { color: colors.onPrimary }]}>
                {t('kudos.compose.post')}
              </Text>
            </PressableScale>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* To */}
            <View style={card}>
              <View style={styles.rowBetween}>
                <Text style={[styles.label, { color: colors.primary }]}>
                  {t('kudos.compose.to')}
                </Text>
                <Text style={[styles.counter, { color: colors.textSecondary }]}>
                  {n === 0
                    ? t('kudos.compose.nobody')
                    : n === 1
                      ? t('kudos.compose.oneSelected')
                      : t('kudos.compose.selected', { count: n, max: kudosRules.maxRecipients })}
                </Text>
              </View>

              {n === 0 && (
                <Text style={[styles.hint, { color: colors.textSecondary }]}>
                  {t('kudos.compose.pickHint')}
                </Text>
              )}

              {n > 0 && !collapsed && (
                <ScrollView
                  style={styles.chipsBox}
                  nestedScrollEnabled
                  contentContainerStyle={styles.chipsWrap}
                >
                  {recipients.map((p) => (
                    <View
                      key={p.id}
                      style={[
                        styles.personChip,
                        {
                          backgroundColor: dark ? colors.primaryMuted : palette.maroon50,
                          borderColor: dark ? colors.primaryMuted : palette.maroon100,
                        },
                      ]}
                    >
                      <Avatar person={p} size={28} />
                      <Text
                        style={[
                          styles.personChipText,
                          { color: dark ? colors.onHero : palette.maroon700 },
                        ]}
                        numberOfLines={1}
                      >
                        {firstName(p.fullName)}
                      </Text>
                      <PressableScale
                        onPress={() => removeRecipient(p.id)}
                        accessibilityRole="button"
                        accessibilityLabel={t('kudos.compose.remove', { name: p.fullName })}
                        hitSlop={8}
                        style={styles.chipRemove}
                      >
                        <Icon
                          name="close"
                          color={dark ? colors.onHero : colors.primary}
                          size={14}
                          strokeWidth={2.6}
                        />
                      </PressableScale>
                    </View>
                  ))}
                </ScrollView>
              )}

              {collapsed && (
                <PressableScale
                  onPress={() => setShowAll(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t('kudos.compose.recipientsA11y', {
                    names: names.join(', '),
                  })}
                  style={[
                    styles.stack,
                    {
                      backgroundColor: dark ? colors.primaryMuted : palette.maroon50,
                      borderColor: dark ? colors.primaryMuted : palette.maroon100,
                    },
                  ]}
                >
                  <View style={styles.stackAvatars}>
                    {recipients.slice(0, 4).map((p, i) => (
                      <View key={p.id} style={i > 0 && styles.stackOverlap}>
                        <Avatar
                          person={p}
                          size={34}
                          ring={dark ? colors.primaryMuted : palette.maroon50}
                        />
                      </View>
                    ))}
                    {n > 4 && (
                      <View
                        style={[
                          styles.stackMore,
                          styles.stackOverlap,
                          { borderColor: dark ? colors.primaryMuted : palette.maroon50 },
                        ]}
                      >
                        <Text style={styles.stackMoreText}>{`+${n - 4}`}</Text>
                      </View>
                    )}
                  </View>
                  <Text
                    style={[styles.stackText, { color: dark ? colors.onHero : palette.maroon700 }]}
                    numberOfLines={1}
                  >
                    {n - 2 === 1
                      ? t('kudos.compose.summaryOne', { names: names.slice(0, 2).join(', ') })
                      : t('kudos.compose.summary', {
                          names: names.slice(0, 2).join(', '),
                          count: n - 2,
                        })}
                  </Text>
                  <Text style={[styles.stackEdit, { color: colors.primary }]}>
                    {t('kudos.compose.edit')}
                  </Text>
                </PressableScale>
              )}

              {n > CHIP_LIMIT && (
                <View style={styles.rowBetween}>
                  <PressableScale
                    onPress={() => setShowAll(!showAll)}
                    accessibilityRole="button"
                    style={styles.linkButton}
                  >
                    <Text style={[styles.link, { color: colors.primary }]}>
                      {showAll
                        ? t('kudos.compose.showLess')
                        : t('kudos.compose.showAll', { count: n })}
                    </Text>
                  </PressableScale>
                  <PressableScale
                    onPress={() => {
                      setToIds([]);
                      setShowAll(false);
                    }}
                    accessibilityRole="button"
                    style={styles.linkButton}
                  >
                    <Text style={[styles.linkMuted, { color: colors.textSecondary }]}>
                      {t('kudos.compose.clearAll')}
                    </Text>
                  </PressableScale>
                </View>
              )}

              <View style={[styles.search, { backgroundColor: colors.surfaceMuted }]}>
                <Icon name="search" color={colors.textSecondary} size={18} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('kudos.compose.search')}
                  placeholderTextColor={colors.textSecondary}
                  accessibilityLabel={t('kudos.compose.search')}
                  style={[styles.searchInput, { color: colors.textPrimary }]}
                />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hRow}
              >
                {[
                  { id: 'all', name: t('kudos.compose.allDepartments') },
                  ...(directory?.departments ?? []),
                ].map((d) => {
                  const on = department === d.id;
                  const count = colleagues.filter(
                    (p) => d.id === 'all' || p.departmentId === d.id,
                  ).length;
                  return (
                    <PressableScale
                      key={d.id}
                      onPress={() => setDepartment(d.id)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: on }}
                      style={[chipStyle(on), styles.deptChip]}
                    >
                      <Text style={chipText(on)}>{d.name}</Text>
                      <Text
                        style={[
                          styles.deptCount,
                          { color: on ? colors.onPrimary : colors.textSecondary },
                        ]}
                      >
                        {count}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.peopleRow}
              >
                {visiblePeople.length === 0 && (
                  <Text style={[styles.hint, { color: colors.textSecondary }]}>
                    {t('kudos.compose.noMatch')}
                  </Text>
                )}
                {visiblePeople.map((p) => {
                  const selected = toIds.includes(p.id);
                  return (
                    <PressableScale
                      key={p.id}
                      onPress={() => toggleRecipient(p.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={`${p.fullName}, ${p.departmentName}`}
                      style={styles.person}
                    >
                      <View>
                        <Avatar
                          person={p}
                          size={46}
                          ring={selected ? colors.primary : undefined}
                          ringWidth={3}
                        />
                        {selected && (
                          <View
                            style={[
                              styles.check,
                              { backgroundColor: colors.primary, borderColor: colors.surface },
                            ]}
                          >
                            <Icon name="check" color={colors.onPrimary} size={11} strokeWidth={4} />
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.personName,
                          { color: selected ? colors.primary : colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {firstName(p.fullName)}
                      </Text>
                      {department === 'all' && (
                        <Text
                          style={[styles.personDept, { color: colors.textSecondary }]}
                          numberOfLines={1}
                        >
                          {p.departmentName}
                        </Text>
                      )}
                    </PressableScale>
                  );
                })}
              </ScrollView>
            </View>

            {/* Message and value */}
            <View style={card}>
              <View style={styles.messageRow}>
                <Avatar
                  person={{
                    id: me.id,
                    fullName: me.fullName,
                    departmentId: '',
                    departmentName: me.departmentName,
                  }}
                  size={36}
                />
                <TextInput
                  value={message}
                  onChangeText={(text) => {
                    setMessage(text);
                    setCursor(text.length);
                  }}
                  onSelectionChange={(e: TextInputSelectionChangeEvent) =>
                    setCursor(e.nativeEvent.selection.end)
                  }
                  multiline
                  maxLength={kudosRules.maxMessageLength}
                  placeholder={
                    n === 0
                      ? t('kudos.compose.placeholderNone')
                      : n === 1
                        ? t('kudos.compose.placeholderOne', { name: names[0] })
                        : t('kudos.compose.placeholderMany')
                  }
                  placeholderTextColor={colors.textSecondary}
                  accessibilityLabel={t('kudos.compose.message')}
                  style={[styles.messageInput, { color: colors.textPrimary }]}
                />
              </View>

              {mentionResults.length > 0 && (
                <View
                  style={[
                    styles.mentions,
                    { backgroundColor: colors.surface, borderColor: colors.surfaceMuted },
                  ]}
                >
                  {mentionResults.map((p) => {
                    const added = toIds.includes(p.id);
                    return (
                      <PressableScale
                        key={p.id}
                        onPress={() => pickMention(p)}
                        pressedScale={0.98}
                        accessibilityRole="button"
                        accessibilityLabel={p.fullName}
                        style={[styles.mention, { borderBottomColor: colors.surfaceMuted }]}
                      >
                        <Avatar person={p} size={32} />
                        <View style={styles.flex}>
                          <Text style={[styles.mentionName, { color: colors.textPrimary }]}>
                            {p.fullName}
                          </Text>
                          <Text style={[styles.mentionDept, { color: colors.textSecondary }]}>
                            {p.departmentName}
                          </Text>
                        </View>
                        <Text style={[styles.mentionHint, { color: colors.primary }]}>
                          {added ? t('kudos.compose.mentionIn') : t('kudos.compose.mentionAdd')}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </View>
              )}

              <View style={styles.rowBetween}>
                <Text style={[styles.hintSmall, { color: colors.textSecondary }]}>
                  {t('kudos.compose.mentionHint')}
                </Text>
                <Text
                  style={[
                    styles.hintSmall,
                    {
                      color:
                        message.length > kudosRules.maxMessageLength - 20
                          ? colors.danger
                          : colors.textSecondary,
                    },
                  ]}
                >
                  {`${message.length} / ${kudosRules.maxMessageLength}`}
                </Text>
              </View>
              <View style={[styles.divider, { backgroundColor: colors.surfaceMuted }]} />
              <Text style={label}>{t('kudos.compose.valuesTitle')}</Text>
              <View style={styles.wrap}>
                {kudosValues.map((v) => (
                  <PressableScale
                    key={v}
                    onPress={() => setValue(v)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: value === v }}
                    style={chipStyle(value === v)}
                  >
                    <Text style={chipText(value === v)}>{t(`kudos.values.${v}`)}</Text>
                  </PressableScale>
                ))}
              </View>
            </View>

            {/* Sticker */}
            <View style={card}>
              <View style={styles.rowBetween}>
                <Text style={label}>{t('kudos.compose.stickerTitle')}</Text>
                <Text style={[styles.hintSmall, { color: colors.textSecondary }]}>
                  {t('kudos.compose.optional')}
                </Text>
              </View>
              <View style={styles.grid}>
                {stickerIds.map((id) => {
                  const s = stickers[id];
                  const on = sticker === id;
                  return (
                    <PressableScale
                      key={id}
                      onPress={() => setSticker(on ? null : id)}
                      pressedScale={0.9}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={t(`kudos.stickers.${id}`)}
                      style={[
                        styles.stickerTile,
                        {
                          backgroundColor: s.bg,
                          borderColor: on ? s.edge : 'transparent',
                          transform: on ? [{ rotate: '-5deg' }, { scale: 1.04 }] : [],
                        },
                      ]}
                    >
                      <Text style={[styles.stickerArabic, { color: s.fg }]}>{s.arabic}</Text>
                      <Text style={[styles.stickerLatin, { color: s.fg }]}>
                        {t(`kudos.stickers.${id}`)}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            </View>

            {/* Coins */}
            <View
              style={[
                styles.card,
                styles.coinCard,
                {
                  backgroundColor: colors.coinMuted,
                  borderColor: dark ? colors.border : '#F1E3B4',
                },
              ]}
            >
              <View style={styles.coinHead}>
                <CoinIcon size={30} />
                <View style={styles.flex}>
                  <Text style={[styles.coinTitle, { color: gold }]}>
                    {t('kudos.compose.coinsTitle')}
                  </Text>
                  <Text style={[styles.hintSmall, { color: goldSoft }]}>
                    {t('kudos.compose.coinsLeft', { count: left })}
                  </Text>
                </View>
                <View style={styles.coinTotal}>
                  <Text style={[styles.coinTotalValue, { color: gold }]}>{coinTotal}</Text>
                  <Text style={[styles.hintSmall, { color: goldSoft }]}>
                    {t('kudos.compose.total')}
                  </Text>
                </View>
              </View>

              {n > 1 && (
                <View
                  style={[
                    styles.segment,
                    { backgroundColor: dark ? colors.surface : 'rgba(140, 111, 18, 0.12)' },
                  ]}
                  accessibilityRole="radiogroup"
                >
                  {(['split', 'each'] as const).map((m) => {
                    const on = mode === m;
                    return (
                      <PressableScale
                        key={m}
                        onPress={() => chooseMode(m)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        style={[
                          styles.segmentItem,
                          on && {
                            backgroundColor: dark ? colors.surfaceMuted : palette.neutral0,
                            boxShadow: '0 2px 6px rgba(94, 74, 12, 0.15)',
                          },
                        ]}
                      >
                        <Text style={[styles.segmentText, { color: on ? gold : goldSoft }]}>
                          {m === 'split' ? t('kudos.compose.split') : t('kudos.compose.individual')}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </View>
              )}

              {isSplit && (
                <View style={styles.amounts}>
                  {SPLIT_TOTALS.map((a) => {
                    const ok = a <= left && (a === 0 || a >= Math.max(n, 1));
                    const on = total === a;
                    return (
                      <PressableScale
                        key={a}
                        onPress={() =>
                          ok ? setTotal(a) : error(a > left ? 'dailyCapReached' : 'notEnough')
                        }
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on, disabled: !ok }}
                        style={[
                          styles.amount,
                          {
                            borderColor: on ? palette.gold500 : dark ? colors.border : '#F1E3B4',
                            backgroundColor: on
                              ? palette.gold500
                              : ok
                                ? colors.surface
                                : colors.surfaceMuted,
                            opacity: ok ? 1 : 0.5,
                          },
                        ]}
                      >
                        <Text style={[styles.amountText, { color: on ? palette.neutral0 : gold }]}>
                          {a === 0 ? t('kudos.compose.none') : a}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </View>
              )}

              {n > 0 && (coinTotal > 0 || !isSplit) && (
                <ScrollView
                  style={[styles.alloc, { backgroundColor: colors.surface }]}
                  nestedScrollEnabled
                >
                  {recipients.map((p, i) => {
                    const amount = isSplit ? each : (per[p.id] ?? 0);
                    return (
                      <View
                        key={p.id}
                        style={[
                          styles.allocRow,
                          i < n - 1 && {
                            borderBottomWidth: 1,
                            borderBottomColor: colors.surfaceMuted,
                          },
                        ]}
                      >
                        <Avatar person={p} size={30} />
                        <Text
                          style={[styles.allocName, { color: colors.textPrimary }]}
                          numberOfLines={1}
                        >
                          {firstName(p.fullName)}
                        </Text>
                        {isSplit ? (
                          <View style={styles.allocFixed}>
                            <CoinIcon size={14} />
                            <Text style={[styles.allocValue, { color: gold }]}>{amount}</Text>
                          </View>
                        ) : (
                          <View style={styles.stepper}>
                            <PressableScale
                              onPress={() => step(p.id, -STEP)}
                              accessibilityRole="button"
                              accessibilityLabel={t('kudos.compose.fewer', { name: p.fullName })}
                              style={[
                                styles.stepButton,
                                { borderColor: palette.gold500, backgroundColor: colors.surface },
                              ]}
                            >
                              <Icon
                                name="minus"
                                color={palette.gold700}
                                size={16}
                                strokeWidth={2.6}
                              />
                            </PressableScale>
                            <Text style={[styles.allocValue, styles.stepValue, { color: gold }]}>
                              {amount}
                            </Text>
                            <PressableScale
                              onPress={() => step(p.id, STEP)}
                              accessibilityRole="button"
                              accessibilityLabel={t('kudos.compose.more', { name: p.fullName })}
                              style={[
                                styles.stepButton,
                                { borderColor: palette.gold500, backgroundColor: palette.gold500 },
                              ]}
                            >
                              <Icon
                                name="plus"
                                color={palette.neutral0}
                                size={16}
                                strokeWidth={2.6}
                              />
                            </PressableScale>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </ScrollView>
              )}

              {remainder > 0 && (
                <Text style={[styles.hintSmall, { color: goldSoft }]}>
                  {t('kudos.compose.splitNote', { count: remainder, total: coinTotal })}
                </Text>
              )}
            </View>
          </ScrollView>

          {/* Bottom action */}
          <View
            style={[
              styles.footer,
              {
                paddingBottom: insets.bottom + spacing.md,
                backgroundColor: colors.surface,
                borderTopColor: colors.surfaceMuted,
              },
            ]}
          >
            <PressableScale
              onPress={() => void submit()}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canPost, busy: submitting }}
              style={[
                styles.postButton,
                { backgroundColor: colors.primary, opacity: canPost ? 1 : 0.5 },
              ]}
            >
              <Icon name="send" color={colors.onPrimary} size={18} strokeWidth={2.2} />
              <Text style={[styles.postText, { color: colors.onPrimary }]}>
                {coinTotal > 0
                  ? t('kudos.compose.postButtonCoins', { count: coinTotal })
                  : t('kudos.compose.postButton')}
              </Text>
            </PressableScale>
          </View>
        </KeyboardAvoidingView>

        <Toast
          message={toast.message}
          tone={toast.tone}
          id={toast.id}
          bottom={insets.bottom + 90}
          onHide={toast.hide}
        />
      </Animated.View>
    </View>
  );
}

/** The composer grows from the floating button, which sits at the bottom end corner. */
const growOrigin = I18nManager.isRTL ? '10% 92%' : '90% 92%';

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scrim: { backgroundColor: 'rgba(20, 6, 11, 0.35)' },
  sheet: { flex: 1, overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: typography.weight.heavy, textAlign: 'left' },
  subtitle: { fontSize: 12, textAlign: 'left' },
  headerPost: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  headerPostText: { fontSize: 14, fontWeight: typography.weight.bold },
  content: { padding: spacing.lg, gap: spacing.md },
  card: { borderRadius: radius.lg, padding: 14, gap: spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    textAlign: 'left',
  },
  counter: { fontSize: 12, fontWeight: typography.weight.semibold },
  hint: { fontSize: 14, textAlign: 'left', paddingVertical: spacing.sm },
  hintSmall: { fontSize: 12, textAlign: 'left' },
  chipsBox: { maxHeight: 124 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  personChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    maxWidth: 170,
    paddingStart: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  personChipText: { flexShrink: 1, fontSize: 13, fontWeight: typography.weight.bold },
  chipRemove: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  stackAvatars: { flexDirection: 'row' },
  stackOverlap: { marginStart: -10 },
  stackMore: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 2,
    backgroundColor: palette.maroon500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackMoreText: { color: palette.neutral0, fontSize: 11, fontWeight: typography.weight.heavy },
  stackText: { flex: 1, fontSize: 13, fontWeight: typography.weight.semibold, textAlign: 'left' },
  stackEdit: { fontSize: 13, fontWeight: typography.weight.bold },
  linkButton: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 4 },
  link: { fontSize: 13, fontWeight: typography.weight.bold },
  linkMuted: { fontSize: 13, fontWeight: typography.weight.semibold },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0, textAlign: 'auto' },
  hRow: { gap: 6 },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  chipText: { fontSize: 13, fontWeight: typography.weight.semibold },
  deptChip: { gap: 6, paddingHorizontal: 12 },
  deptCount: { fontSize: 11, opacity: 0.75 },
  peopleRow: { gap: 6, minHeight: 84 },
  person: { width: 66, alignItems: 'center', gap: 6, paddingVertical: 4 },
  check: {
    position: 'absolute',
    end: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personName: { fontSize: 12, fontWeight: typography.weight.semibold, maxWidth: 66 },
  personDept: { fontSize: 10, marginTop: -4, maxWidth: 66 },
  messageRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  messageInput: {
    flex: 1,
    minHeight: 104,
    maxHeight: 200,
    fontSize: 16,
    lineHeight: 23,
    paddingTop: 6,
    textAlignVertical: 'top',
    textAlign: 'auto',
  },
  mentions: {
    marginStart: 46,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    boxShadow: '0 10px 28px rgba(24, 21, 20, 0.14)',
  },
  mention: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  mentionName: { fontSize: 14, fontWeight: typography.weight.bold, textAlign: 'left' },
  mentionDept: { fontSize: 12, textAlign: 'left' },
  mentionHint: { fontSize: 11, fontWeight: typography.weight.bold },
  divider: { height: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grid: { flexDirection: 'row', gap: spacing.sm },
  stickerTile: {
    flex: 1,
    height: 70,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerArabic: { fontSize: 19, lineHeight: 26, fontWeight: typography.weight.bold },
  stickerLatin: {
    fontSize: 9,
    fontWeight: typography.weight.heavy,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  coinCard: { borderWidth: 1 },
  coinHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  coinTitle: { fontSize: 15, fontWeight: typography.weight.bold, textAlign: 'left' },
  coinTotal: { alignItems: 'flex-end' },
  coinTotalValue: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: typography.weight.heavy,
    fontVariant: ['tabular-nums'],
  },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 14, gap: 4 },
  segmentItem: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 13, fontWeight: typography.weight.bold },
  amounts: { flexDirection: 'row', gap: spacing.sm },
  amount: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountText: { fontSize: 14, fontWeight: typography.weight.bold },
  alloc: { maxHeight: 248, borderRadius: 14, paddingHorizontal: 10 },
  allocRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  allocName: { flex: 1, fontSize: 14, fontWeight: typography.weight.semibold, textAlign: 'left' },
  allocFixed: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  allocValue: { fontSize: 15, fontWeight: typography.weight.heavy, fontVariant: ['tabular-nums'] },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { minWidth: 28, textAlign: 'center' },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1 },
  postButton: {
    height: 54,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  postText: { fontSize: 16, fontWeight: typography.weight.bold },
});

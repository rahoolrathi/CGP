import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../../shared/navigation/ScreenHeader';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { Icon } from '../../shared/ui/Icon';
import { PressableScale } from '../../shared/ui/PressableScale';
import { useCurrentEmployee } from '../identity/currentEmployee';
import {
  kudosRules,
  type Colleague,
  type KudosComment,
  type KudosErrorCode,
  type KudosPost,
  type ReactionSummary,
  type ReactionTarget,
} from './data';
import { kudosActions, useKudosPost, useKudosState } from './data/kudosStore';
import { myEmojis } from './data/logic';
import { CoinsSheet, PeopleSheet, ReactorsSheet } from './ui/DetailSheets';
import { EmojiPicker } from './ui/EmojiPicker';
import { GiftSheet } from './ui/GiftSheet';
import {
  AddReactionButton,
  Avatar,
  AvatarStack,
  CoinIcon,
  firstName,
  MessageText,
  ReactionChip,
  StickerStamp,
  timeAgo,
  ValueTag,
} from './ui/parts';
import { Toast, useToast } from '../../shared/ui/Toast';
import { WallSkeleton } from './ui/PostSkeleton';
import { ErrorState } from '../../shared/ui/ErrorState';
import { ReportSheet, type ReportTarget } from './ui/ReportSheet';
import { useCoinBalance } from '../../shared/coins/coinBalance';

type Sheet = 'people' | 'coins' | null;

/** One kudos in full: whole message, every reaction, coins, and the conversation. */
export function KudosDetailScreen({ postId }: { postId: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const post = useKudosPost(postId);
  const [failed, setFailed] = useState<KudosErrorCode | null>(null);

  useEffect(() => {
    if (post) return;
    let alive = true;
    void kudosActions.loadPost(postId).then((error) => {
      if (alive) setFailed(error);
    });
    return () => {
      alive = false;
    };
    // Only when a different post is asked for; `post` arriving must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('kudos.detail.title')} />
      {post ? (
        <Detail post={post} />
      ) : failed ? (
        <ErrorState
          message={t(`kudos.errors.${failed}`, { max: kudosRules.maxRecipients })}
          onRetry={() => {
            setFailed(null);
            void kudosActions.loadPost(postId).then(setFailed);
          }}
        />
      ) : (
        <View style={styles.content}>
          <WallSkeleton count={1} />
        </View>
      )}
    </View>
  );
}

function Detail({ post }: { post: KudosPost }) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const insets = useSafeAreaInsets();
  const me = useCurrentEmployee();
  const state = useKudosState();
  const toast = useToast();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [reactorsTab, setReactorsTab] = useState<string | null | undefined>(undefined);
  const [pickTarget, setPickTarget] = useState<ReactionTarget | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [gifting, setGifting] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const people = useMemo(() => state.directory?.colleagues ?? [], [state.directory]);
  const wallet = state.wallet;
  // The shared balance is the freshest (a badge or streak award elsewhere updates it at once).
  const balance = useCoinBalance(wallet?.balance ?? null) ?? 0;
  // You can give what today's cap allows, but never more than you have.
  const left = wallet ? Math.max(Math.min(wallet.dailyGiftCap - wallet.givenToday, balance), 0) : 0;
  const iAmRecipient = post.recipients.some((r) => r.id === me.id);
  const many = post.recipients.length > 1;
  const totalReactions = post.reactions.reduce((sum, r) => sum + r.count, 0);
  const topReactions = [...post.reactions].sort((a, b) => b.count - a.count);
  const mineCount = post.reactions.filter((r) => r.mine).length;
  const coinColor = dark ? colors.coin : palette.gold700;

  const errorText = useCallback(
    (code: KudosErrorCode) => t(`kudos.errors.${code}`, { max: kudosRules.maxRecipients }),
    [t],
  );

  const react = async (target: ReactionTarget, emoji: string) => {
    const error = await kudosActions.toggleReaction(target, emoji);
    if (error) toast.show(errorText(error), 'error');
  };

  const openGift = () => {
    setSheet(null);
    if (left <= 0) toast.show(errorText('dailyCapReached'), 'error');
    else setGifting(true);
  };

  const sendComment = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    const error = await kudosActions.addComment(post.id, text);
    setSending(false);
    if (error) toast.show(errorText(error), 'error');
    else setDraft('');
  };

  const nameOf = (person: Colleague, lower = false) =>
    person.id === me.id
      ? t(lower ? 'kudos.card.youLower' : 'kudos.card.you')
      : firstName(person.fullName);

  const recognisedLine = many
    ? t('kudos.detail.recognisedMany', {
        names: post.recipients
          .slice(0, 2)
          .map((p) => nameOf(p))
          .join(t('kudos.card.listSeparator')),
        count: post.recipients.length - 2,
      })
    : post.recipients[0]
      ? nameOf(post.recipients[0])
      : '';

  const reactionsLine =
    totalReactions === 0
      ? t('kudos.detail.reactionsEmpty')
      : mineCount > 0
        ? t('kudos.detail.reactionsWithYou', { count: totalReactions })
        : t('kudos.detail.reactionsCount', { count: totalReactions });

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <Avatar person={post.author} size={48} />
          <View style={styles.headText}>
            <Text style={[styles.headline, { color: colors.textPrimary }]}>
              <Text style={styles.bold}>{nameOf(post.author)}</Text>
              <Text
                style={{ color: colors.textSecondary }}
              >{` ${t('kudos.card.recognised')} `}</Text>
              <Text style={styles.bold}>
                {post.recipients.map((p) => nameOf(p, true)).join(t('kudos.card.listSeparator'))}
              </Text>
            </Text>
            <Text style={[styles.meta, { color: colors.textSecondary }]}>
              {`${post.author.departmentName} · ${timeAgo(post.createdAt, t)}`}
            </Text>
          </View>
        </View>

        <View style={styles.tags}>
          <ValueTag value={post.value} />
          {post.sticker && <StickerStamp id={post.sticker} large />}
        </View>

        <MessageText
          text={post.message}
          people={people}
          style={[styles.message, { color: colors.textPrimary }]}
        />

        <View style={styles.chips}>
          {topReactions.map((reaction) => (
            <ReactionChip
              key={reaction.emoji}
              reaction={reaction}
              onPress={() => void react({ postId: post.id }, reaction.emoji)}
            />
          ))}
          <AddReactionButton
            onPress={() => setPickTarget({ postId: post.id })}
            label={t('kudos.reactions.add')}
            size={36}
          />
        </View>

        <View
          style={[styles.summary, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <SummaryRow
            onPress={() => setSheet('people')}
            label={t('kudos.detail.recognised')}
            value={recognisedLine}
            leading={
              many ? (
                <AvatarStack
                  people={post.recipients}
                  size={30}
                  max={3}
                  overlap={10}
                  ring={colors.surface}
                />
              ) : (
                post.recipients[0] && <Avatar person={post.recipients[0]} size={32} />
              )
            }
          />
          <Divider />
          <SummaryRow
            onPress={() => setSheet('coins')}
            label={t('kudos.detail.coins')}
            value={
              post.coins > 0
                ? `${t('kudos.detail.coinsAmount', { count: post.coins })} ${t(
                    'kudos.detail.fromGivers',
                    { count: new Set(post.coinEvents.map((e) => e.giver.id)).size },
                  )}`
                : t('kudos.detail.coinsNone')
            }
            valueColor={post.coins > 0 ? coinColor : undefined}
            leading={
              <View style={[styles.round, { backgroundColor: colors.coinMuted }]}>
                <CoinIcon size={18} />
              </View>
            }
            trailing={
              iAmRecipient ? undefined : (
                <PressableScale
                  onPress={openGift}
                  accessibilityRole="button"
                  accessibilityLabel={t('kudos.card.giftButton')}
                  style={[styles.giftPill, { backgroundColor: colors.primary }]}
                >
                  <CoinIcon size={14} />
                  <Text style={[styles.giftText, { color: colors.onPrimary }]}>
                    {t('kudos.card.gift')}
                  </Text>
                </PressableScale>
              )
            }
          />
          <Divider />
          <SummaryRow
            onPress={totalReactions > 0 ? () => setReactorsTab(null) : undefined}
            label={t('kudos.detail.reactions')}
            value={reactionsLine}
            leading={
              <View style={styles.bubbles}>
                {topReactions.slice(0, 3).map((r, index) => (
                  <View
                    key={r.emoji}
                    style={[
                      styles.bubble,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.surface,
                        marginStart: index === 0 ? 0 : -10,
                        zIndex: 3 - index,
                      },
                    ]}
                  >
                    <Text style={styles.bubbleEmoji} allowFontScaling={false}>
                      {r.emoji}
                    </Text>
                  </View>
                ))}
                {topReactions.length === 0 && (
                  <View style={[styles.round, { backgroundColor: colors.surfaceMuted }]}>
                    <Icon name="smilePlus" color={colors.textSecondary} size={18} />
                  </View>
                )}
              </View>
            }
          />
        </View>

        {post.author.id !== me.id && (
          <PressableScale
            onPress={() => setReportTarget({ postId: post.id })}
            accessibilityRole="button"
            style={styles.reportLink}
          >
            <Icon name="flag" color={colors.textSecondary} size={15} />
            <Text style={[styles.reportText, { color: colors.textSecondary }]}>
              {t('kudos.report.postLink')}
            </Text>
          </PressableScale>
        )}

        <Text style={[styles.section, { color: colors.textPrimary }]} accessibilityRole="header">
          {t('kudos.detail.comments', { count: post.comments.length })}
        </Text>
        {post.comments.length === 0 && (
          <Text style={[styles.noComments, { color: colors.textSecondary }]}>
            {t('kudos.detail.noComments')}
          </Text>
        )}
        {post.comments.map((comment) => (
          <CommentRow
            key={comment.id}
            comment={comment}
            meId={me.id}
            people={people}
            onReact={(emoji) => void react({ postId: post.id, commentId: comment.id }, emoji)}
            onPick={() => setPickTarget({ postId: post.id, commentId: comment.id })}
            onReport={
              comment.author.id === me.id
                ? undefined
                : () => setReportTarget({ postId: post.id, commentId: comment.id })
            }
          />
        ))}
      </ScrollView>

      <View
        style={[
          styles.composer,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, spacing.sm) + 4,
          },
        ]}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t('kudos.card.commentPlaceholder')}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={t('kudos.card.commentPlaceholder')}
          maxLength={kudosRules.maxCommentLength}
          multiline
          style={[
            styles.input,
            { backgroundColor: colors.surfaceMuted, color: colors.textPrimary },
          ]}
        />
        <PressableScale
          onPress={() => void sendComment()}
          disabled={!draft.trim() || sending}
          accessibilityRole="button"
          accessibilityLabel={t('kudos.card.sendComment')}
          accessibilityState={{ disabled: !draft.trim() || sending, busy: sending }}
          style={[
            styles.send,
            { backgroundColor: colors.primary, opacity: draft.trim() && !sending ? 1 : 0.4 },
          ]}
        >
          <Icon name="send" color={colors.onPrimary} size={18} />
        </PressableScale>
      </View>

      <PeopleSheet
        post={post}
        meId={me.id}
        visible={sheet === 'people'}
        onClose={() => setSheet(null)}
      />
      <CoinsSheet
        post={post}
        meId={me.id}
        visible={sheet === 'coins'}
        onClose={() => setSheet(null)}
        onGift={iAmRecipient ? undefined : openGift}
      />
      {reactorsTab !== undefined && (
        <ReactorsSheet
          post={post}
          meId={me.id}
          visible
          initial={reactorsTab}
          onClose={() => setReactorsTab(undefined)}
        />
      )}
      <EmojiPicker
        visible={pickTarget !== null}
        mine={myEmojis(post, pickTarget)}
        onPick={(emoji) => {
          const target = pickTarget;
          setPickTarget(null);
          if (target) void react(target, emoji);
        }}
        onClose={() => setPickTarget(null)}
      />
      <GiftSheet
        key={gifting ? 'open' : 'closed'}
        post={gifting ? post : null}
        left={left}
        onClose={() => setGifting(false)}
        onDone={(error, summary) => {
          setGifting(false);
          toast.show(error ? errorText(error) : summary, error ? 'error' : 'success');
        }}
      />
      <Toast
        message={toast.message}
        tone={toast.tone}
        id={toast.id}
        bottom={96 + insets.bottom}
        onHide={toast.hide}
      />
      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onDone={(ok) => {
          setReportTarget(null);
          toast.show(t(ok ? 'kudos.report.sent' : 'kudos.report.failed'), ok ? 'success' : 'error');
        }}
      />
    </KeyboardAvoidingView>
  );
}

function Divider() {
  const { colors } = useTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

interface SummaryRowProps {
  label: string;
  value: string;
  valueColor?: string;
  leading: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
}

function SummaryRow({ label, value, valueColor, leading, trailing, onPress }: SummaryRowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.summaryRow}>
      <PressableScale
        onPress={onPress}
        disabled={!onPress}
        pressedScale={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        style={styles.summaryMain}
      >
        <View style={styles.leading}>{leading}</View>
        <View style={styles.summaryText}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{label}</Text>
          <Text
            style={[styles.summaryValue, { color: valueColor ?? colors.textPrimary }]}
            numberOfLines={1}
          >
            {value}
          </Text>
        </View>
        {!trailing && onPress && <Icon name="chevron" color={colors.textSecondary} size={18} />}
      </PressableScale>
      {trailing}
    </View>
  );
}

interface CommentRowProps {
  comment: KudosComment;
  meId: string;
  people: Colleague[];
  onReact: (emoji: string) => void;
  onPick: () => void;
  /** Long-press a colleague's comment to report it. */
  onReport?: () => void;
}

function CommentRow({ comment, meId, people, onReact, onPick, onReport }: CommentRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reactions: ReactionSummary[] = [...comment.reactions].sort((a, b) => b.count - a.count);
  return (
    <View style={styles.comment}>
      <Avatar person={comment.author} size={34} />
      <View style={styles.commentBody}>
        <PressableScale
          onLongPress={onReport}
          disabled={!onReport}
          accessibilityHint={onReport ? t('kudos.report.commentHint') : undefined}
          accessibilityActions={
            onReport ? [{ name: 'report', label: t('kudos.report.commentTitle') }] : undefined
          }
          onAccessibilityAction={onReport}
          style={[styles.bubbleBox, { backgroundColor: colors.surface }]}
        >
          <Text style={[styles.commentName, { color: colors.textPrimary }]} numberOfLines={1}>
            {comment.author.id === meId ? t('kudos.card.you') : comment.author.fullName}
            <Text style={[styles.commentTime, { color: colors.textSecondary }]}>
              {`  ${timeAgo(comment.createdAt, t)}`}
            </Text>
          </Text>
          <MessageText
            text={comment.text}
            people={people}
            style={[styles.commentText, { color: colors.textPrimary }]}
          />
        </PressableScale>
        <View style={styles.commentChips}>
          {reactions.map((reaction) => (
            <ReactionChip
              key={reaction.emoji}
              reaction={reaction}
              small
              onPress={() => onReact(reaction.emoji)}
            />
          ))}
          <AddReactionButton
            onPress={onPick}
            label={t('kudos.reactions.addToComment')}
            size={28}
            iconSize={16}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  centerText: { fontSize: 15, textAlign: 'center' },
  retry: {
    height: 44,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  retryText: { fontSize: 14, fontWeight: typography.weight.bold },
  reportLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  reportText: { fontSize: 13, fontWeight: typography.weight.semibold },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.sm },
  headText: { flex: 1, minWidth: 0 },
  headline: { fontSize: 15, lineHeight: 21, textAlign: 'left' },
  bold: { fontWeight: typography.weight.bold },
  meta: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  message: { fontSize: 16, lineHeight: 24, textAlign: 'left', writingDirection: 'auto' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  summary: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  summaryRow: { flexDirection: 'row', alignItems: 'center', paddingEnd: 12 },
  summaryMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingStart: 14,
    paddingVertical: 12,
    minHeight: 60,
  },
  leading: { minWidth: 36, alignItems: 'flex-start' },
  summaryText: { flex: 1, minWidth: 0 },
  summaryLabel: { fontSize: 12, fontWeight: typography.weight.semibold, textAlign: 'left' },
  summaryValue: {
    fontSize: 14,
    fontWeight: typography.weight.bold,
    marginTop: 1,
    textAlign: 'left',
  },
  divider: { height: StyleSheet.hairlineWidth, marginStart: 62 },
  round: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbles: { flexDirection: 'row', alignItems: 'center' },
  bubble: {
    width: 30,
    height: 30,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleEmoji: { fontSize: 15 },
  giftPill: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  giftText: { fontSize: 13, fontWeight: typography.weight.bold },
  section: {
    fontSize: 16,
    fontWeight: typography.weight.heavy,
    marginTop: spacing.sm,
    textAlign: 'left',
  },
  noComments: { fontSize: 14, textAlign: 'left' },
  comment: { flexDirection: 'row', gap: 10 },
  commentBody: { flex: 1, minWidth: 0, gap: 6 },
  bubbleBox: {
    borderRadius: 16,
    borderTopStartRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  commentName: { fontSize: 13, fontWeight: typography.weight.bold, textAlign: 'left' },
  commentTime: { fontSize: 11, fontWeight: typography.weight.regular },
  commentText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 2,
    textAlign: 'left',
    writingDirection: 'auto',
  },
  commentChips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
    textAlign: 'left',
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

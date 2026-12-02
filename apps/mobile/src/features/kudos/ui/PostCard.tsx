import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import {
  kudosRules,
  reactionKinds,
  type Colleague,
  type KudosPost,
  type ReactionKind,
} from '../data';
import { Avatar, CoinIcon, firstName, MessageText, stickers, timeAgo } from './parts';

const reactionIcons: Record<ReactionKind, IconName> = {
  clap: 'clap',
  love: 'heart',
  fire: 'flame',
};

interface PostCardProps {
  post: KudosPost;
  meId: string;
  people: Colleague[];
  onReact: (postId: string, kind: ReactionKind) => void;
  onComment: (postId: string, text: string) => Promise<boolean>;
  onGift: (post: KudosPost) => void;
}

/** One kudos on the wall: who recognised whom, the message, reactions, gifts and comments. */
export const PostCard = memo(function PostCard({
  post,
  meId,
  people,
  onReact,
  onComment,
  onGift,
}: PostCardProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const [open, setOpen] = useState(
    post.comments.length > 0 && post.recipients.some((r) => r.id === meId),
  );
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const nameOf = (person: Colleague, lower = false) =>
    person.id === meId
      ? t(lower ? 'kudos.card.youLower' : 'kudos.card.you')
      : firstName(person.fullName);
  const [lead, ...others] = post.recipients;
  const sticker = post.sticker ? stickers[post.sticker] : null;
  const muted = colors.textSecondary;

  const send = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    const ok = await onComment(post.id, draft);
    setSending(false);
    if (ok) setDraft('');
  };

  const giftSummary =
    post.coins === 0
      ? t('kudos.card.giftFirst')
      : post.gifterCount === 1
        ? t('kudos.card.giftSummaryOne', { coins: post.coins })
        : t('kudos.card.giftSummary', { coins: post.coins, count: post.gifterCount });

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          boxShadow: dark ? undefined : '0 6px 22px rgba(94, 14, 38, 0.07)',
          borderWidth: dark ? StyleSheet.hairlineWidth : 0,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.head}>
        <View style={styles.pair}>
          <Avatar person={post.author} size={42} ring={colors.surface} />
          {lead && (
            <View style={styles.pairSecond}>
              <Avatar person={lead} size={38} ring={colors.surface} ringWidth={3} />
            </View>
          )}
        </View>
        <View style={styles.headText}>
          <Text style={[styles.headline, { color: colors.textPrimary }]} numberOfLines={2}>
            <Text style={styles.bold}>{nameOf(post.author)}</Text>
            <Text style={{ color: muted }}>{` ${t('kudos.card.recognised')} `}</Text>
            {lead && <Text style={styles.bold}>{nameOf(lead, true)}</Text>}
            {others.length > 0 && (
              <Text style={[styles.bold, { color: colors.primary }]}>
                {` ${t('kudos.card.andMore', { count: others.length })}`}
              </Text>
            )}
          </Text>
          <Text style={[styles.meta, { color: muted }]} numberOfLines={1}>
            {`${lead?.departmentName ?? ''} · ${timeAgo(post.createdAt, t)}`}
          </Text>
        </View>
        {post.coins > 0 && (
          <View style={[styles.coinBadge, { backgroundColor: colors.coinMuted }]}>
            <CoinIcon size={16} />
            <Text style={[styles.coinBadgeText, { color: dark ? colors.coin : palette.gold700 }]}>
              {t('kudos.card.coinsBadge', { count: post.coins })}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.body}>
        <View
          style={[
            styles.valueTag,
            { backgroundColor: dark ? colors.primaryMuted : palette.maroon50 },
          ]}
        >
          <Icon
            name="star"
            color={dark ? colors.onHero : colors.primary}
            size={13}
            strokeWidth={2.2}
          />
          <Text style={[styles.valueText, { color: dark ? colors.onHero : colors.primary }]}>
            {t(`kudos.values.${post.value}`)}
          </Text>
        </View>
        <MessageText
          text={post.message}
          people={people}
          style={[styles.message, { color: colors.textPrimary }]}
        />
        {sticker && post.sticker && (
          <View
            style={[styles.sticker, { backgroundColor: sticker.bg, borderColor: sticker.edge }]}
            accessible
            accessibilityLabel={t(`kudos.stickers.${post.sticker}`)}
          >
            <Text style={[styles.stickerArabic, { color: sticker.fg }]}>{sticker.arabic}</Text>
            <Text style={[styles.stickerLatin, { color: sticker.fg }]}>
              {t(`kudos.stickers.${post.sticker}`)}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.reactions}>
        {reactionKinds.map((kind) => {
          const mine = post.myReactions.includes(kind);
          const count = post.reactions[kind];
          return (
            <PressableScale
              key={kind}
              onPress={() => onReact(post.id, kind)}
              pressedScale={0.88}
              accessibilityRole="button"
              accessibilityState={{ selected: mine }}
              accessibilityLabel={t('kudos.card.reaction', {
                name: t(`kudos.reactions.${kind}`),
                count,
              })}
              style={[
                styles.reaction,
                mine
                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                  : { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Icon
                name={reactionIcons[kind]}
                color={mine ? colors.onPrimary : colors.textSecondary}
                size={16}
              />
              <Text
                style={[
                  styles.reactionText,
                  { color: mine ? colors.onPrimary : colors.textSecondary },
                ]}
              >
                {count}
              </Text>
            </PressableScale>
          );
        })}
        <View style={styles.flex} />
        <PressableScale
          onPress={() => setOpen((value) => !value)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={t('kudos.card.comments', { count: post.comments.length })}
          style={styles.commentToggle}
        >
          <Icon name="message" color={colors.textSecondary} size={17} />
          <Text style={[styles.reactionText, { color: colors.textSecondary }]}>
            {post.comments.length}
          </Text>
        </PressableScale>
      </View>

      <View style={[styles.giftBar, { borderTopColor: colors.surfaceMuted }]}>
        <Text style={[styles.giftSummary, { color: muted }]} numberOfLines={1}>
          {giftSummary}
        </Text>
        <PressableScale
          onPress={() => onGift(post)}
          accessibilityRole="button"
          style={[styles.giftButton, { backgroundColor: colors.primary }]}
        >
          <CoinIcon size={15} />
          <Text style={[styles.giftButtonText, { color: colors.onPrimary }]}>
            {t('kudos.card.giftButton')}
          </Text>
        </PressableScale>
      </View>

      {open && (
        <View
          style={[
            styles.comments,
            {
              backgroundColor: dark ? colors.background : '#FAF8F7',
              borderTopColor: colors.surfaceMuted,
            },
          ]}
        >
          {post.comments.map((comment) => (
            <View key={comment.id} style={styles.comment}>
              <Avatar person={comment.author} size={30} />
              <View
                style={[
                  styles.bubble,
                  { backgroundColor: colors.surface, borderColor: colors.surfaceMuted },
                ]}
              >
                <Text style={[styles.commentName, { color: colors.textPrimary }]}>
                  {nameOf(comment.author)}
                  <Text style={[styles.commentTime, { color: muted }]}>
                    {`  ${timeAgo(comment.createdAt, t)}`}
                  </Text>
                </Text>
                <MessageText
                  text={comment.text}
                  people={people}
                  style={[styles.commentText, { color: colors.textPrimary }]}
                />
              </View>
            </View>
          ))}
          <View style={styles.commentInputRow}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('kudos.card.commentPlaceholder')}
              placeholderTextColor={muted}
              maxLength={kudosRules.maxCommentLength}
              accessibilityLabel={t('kudos.card.commentPlaceholder')}
              onSubmitEditing={send}
              returnKeyType="send"
              style={[
                styles.commentInput,
                {
                  color: colors.textPrimary,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                },
              ]}
            />
            <PressableScale
              onPress={send}
              disabled={!draft.trim() || sending}
              accessibilityRole="button"
              accessibilityLabel={t('kudos.card.sendComment')}
              style={[
                styles.sendButton,
                { backgroundColor: colors.primary, opacity: draft.trim() && !sending ? 1 : 0.45 },
              ]}
            >
              <Icon name="send" color={colors.onPrimary} size={18} />
            </PressableScale>
          </View>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl - 4, overflow: 'hidden' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  pair: { width: 62, height: 44 },
  pairSecond: { position: 'absolute', start: 22, top: 4 },
  headText: { flex: 1, minWidth: 0 },
  headline: { fontSize: 14, lineHeight: 19, textAlign: 'left' },
  bold: { fontWeight: typography.weight.bold },
  meta: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  coinBadgeText: { fontSize: 13, fontWeight: typography.weight.bold },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: 10 },
  valueTag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  valueText: { fontSize: 12, fontWeight: typography.weight.bold },
  message: { fontSize: 15, lineHeight: 22, textAlign: 'left' },
  sticker: {
    alignSelf: 'flex-start',
    transform: [{ rotate: '-4deg' }],
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 3,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  stickerArabic: { fontSize: 26, lineHeight: 34, fontWeight: typography.weight.bold },
  stickerLatin: {
    fontSize: 11,
    fontWeight: typography.weight.heavy,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  reactions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingTop: 14,
    paddingBottom: spacing.md,
  },
  reaction: {
    height: 36,
    minWidth: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  reactionText: { fontSize: 13, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
  flex: { flex: 1 },
  commentToggle: {
    height: 48,
    minWidth: 48,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  giftBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  giftSummary: { flex: 1, fontSize: 13, textAlign: 'left' },
  giftButton: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  giftButtonText: { fontSize: 13, fontWeight: typography.weight.bold },
  comments: { borderTopWidth: 1, padding: spacing.md, paddingHorizontal: spacing.lg, gap: 10 },
  comment: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bubble: {
    flexShrink: 1,
    borderWidth: 1,
    borderRadius: 16,
    borderTopStartRadius: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  commentName: { fontSize: 12, fontWeight: typography.weight.bold, textAlign: 'left' },
  commentTime: { fontWeight: typography.weight.regular },
  commentText: { fontSize: 14, lineHeight: 20, textAlign: 'left' },
  commentInputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  commentInput: {
    flex: 1,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    fontSize: 14,
    textAlign: 'auto',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import { palette, radius, spacing, typography } from '@cgb/ui-tokens';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import type { Colleague, KudosPost, ReactionTarget } from '../data';
import { compactCount } from '../data/logic';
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
} from './parts';

/** Lines of message shown on the wall before "…more". */
const MESSAGE_LINES = 3;
/** Reactions shown on the wall; the rest sit behind a "+N" chip. */
const CARD_REACTIONS = 2;

interface PostCardProps {
  post: KudosPost;
  meId: string;
  people: Colleague[];
  onOpen: (postId: string) => void;
  onReact: (target: ReactionTarget, emoji: string) => void;
  onPickReaction: (target: ReactionTarget) => void;
  onGift: (post: KudosPost) => void;
}

/**
 * One kudos on the wall: who recognised whom, a 3-line preview of the message,
 * the top reactions and one row of actions. Tapping anywhere else opens the details.
 */
export const PostCard = memo(function PostCard({
  post,
  meId,
  people,
  onOpen,
  onReact,
  onPickReaction,
  onGift,
}: PostCardProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const [clamped, setClamped] = useState(false);

  const nameOf = (person: Colleague, lower = false) =>
    person.id === meId
      ? t(lower ? 'kudos.card.youLower' : 'kudos.card.you')
      : firstName(person.fullName);
  const recipients = post.recipients;
  const many = recipients.length > 1;
  const named = recipients.slice(0, 2);
  const extra = recipients.length - named.length;
  const iAmRecipient = recipients.some((r) => r.id === meId);
  const top = [...post.reactions].sort((a, b) => b.count - a.count).slice(0, CARD_REACTIONS);
  const hiddenReactions = post.reactions.length - top.length;
  const muted = colors.textSecondary;
  const open = () => onOpen(post.id);

  const meta = many
    ? t('kudos.card.people', { count: recipients.length })
    : (recipients[0]?.departmentName ?? '');

  return (
    <PressableScale
      onPress={open}
      pressedScale={0.985}
      accessibilityRole="button"
      accessibilityHint={t('kudos.card.openHint')}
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
        {many ? (
          <View style={styles.groupFaces}>
            <Avatar person={post.author} size={40} ring={colors.surface} />
            <View style={styles.groupStack}>
              <AvatarStack
                people={recipients}
                size={28}
                max={2}
                overlap={5}
                ring={colors.surface}
              />
            </View>
          </View>
        ) : (
          <View style={styles.pair}>
            <Avatar person={post.author} size={42} ring={colors.surface} />
            {recipients[0] && (
              <View style={styles.pairSecond}>
                <Avatar person={recipients[0]} size={38} ring={colors.surface} ringWidth={3} />
              </View>
            )}
          </View>
        )}
        <View style={styles.headText}>
          <Text style={[styles.headline, { color: colors.textPrimary }]} numberOfLines={2}>
            <Text style={styles.bold}>{nameOf(post.author)}</Text>
            <Text style={{ color: muted }}>{` ${t('kudos.card.recognised')} `}</Text>
            <Text style={styles.bold}>
              {named.map((p) => nameOf(p, true)).join(t('kudos.card.listSeparator'))}
            </Text>
            {extra > 0 && (
              <Text style={[styles.bold, { color: colors.primary }]}>
                {` ${t('kudos.card.andMore', { count: extra })}`}
              </Text>
            )}
          </Text>
          <Text style={[styles.meta, { color: muted }]} numberOfLines={1}>
            {`${meta} · ${timeAgo(post.createdAt, t)}`}
          </Text>
        </View>
      </View>

      <View style={styles.tags}>
        <ValueTag value={post.value} />
        {post.sticker && <StickerStamp id={post.sticker} />}
        {post.coins > 0 && (
          <View
            style={[styles.coinBadge, { backgroundColor: colors.coinMuted }]}
            accessible
            accessibilityLabel={t('kudos.card.coinsA11y', { count: post.coins })}
          >
            <CoinIcon size={15} />
            <Text style={[styles.coinBadgeText, { color: dark ? colors.coin : palette.gold700 }]}>
              {t('kudos.card.coinsBadge', { count: compactCount(post.coins) })}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.messageBox}>
        {/* Invisible full-length copy: tells us whether the visible text runs past 3 lines. */}
        <View
          style={styles.measure}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <MessageText
            text={post.message}
            people={people}
            style={styles.message}
            onTextLayout={(event) => setClamped(event.nativeEvent.lines.length > MESSAGE_LINES)}
          />
        </View>
        <MessageText
          text={post.message}
          people={people}
          numberOfLines={MESSAGE_LINES}
          style={[styles.message, { color: colors.textPrimary }]}
        />
        {clamped && (
          <PressableScale
            onPress={open}
            pressedScale={0.94}
            accessibilityRole="button"
            accessibilityLabel={t('kudos.card.readMore')}
            style={[styles.more, morePlacement(post.message)]}
          >
            <Svg width={28} height={22}>
              <Defs>
                <LinearGradient
                  id={`fade-${post.id}`}
                  x1={rtlText(post.message) ? '1' : '0'}
                  y1="0"
                  x2={rtlText(post.message) ? '0' : '1'}
                  y2="0"
                >
                  <Stop offset="0" stopColor={colors.surface} stopOpacity={0} />
                  <Stop offset="1" stopColor={colors.surface} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect width={28} height={22} fill={`url(#fade-${post.id})`} />
            </Svg>
            <Text style={[styles.moreText, { color: muted, backgroundColor: colors.surface }]}>
              {t('kudos.card.more')}
            </Text>
          </PressableScale>
        )}
      </View>

      <View style={styles.actions}>
        <View style={styles.chips}>
          {top.map((reaction) => (
            <ReactionChip
              key={reaction.emoji}
              reaction={reaction}
              onPress={() => onReact({ postId: post.id }, reaction.emoji)}
            />
          ))}
          {hiddenReactions > 0 && (
            <PressableScale
              onPress={open}
              pressedScale={0.9}
              accessibilityRole="button"
              accessibilityLabel={t('kudos.card.moreReactions', { count: hiddenReactions })}
              style={[
                styles.moreChip,
                { backgroundColor: colors.background, borderColor: colors.surfaceMuted },
              ]}
            >
              <Text style={[styles.moreChipText, { color: muted }]}>{`+${hiddenReactions}`}</Text>
            </PressableScale>
          )}
        </View>
        <AddReactionButton
          onPress={() => onPickReaction({ postId: post.id })}
          label={t('kudos.reactions.add')}
          size={40}
        />
        <PressableScale
          onPress={open}
          pressedScale={0.9}
          accessibilityRole="button"
          accessibilityLabel={t('kudos.card.comments', { count: post.comments.length })}
          style={styles.commentButton}
        >
          <Icon name="message" color={muted} size={19} />
          {post.comments.length > 0 && (
            <Text style={[styles.commentCount, { color: muted }]}>
              {compactCount(post.comments.length)}
            </Text>
          )}
        </PressableScale>
        {!iAmRecipient && (
          <PressableScale
            onPress={() => onGift(post)}
            accessibilityRole="button"
            accessibilityLabel={t('kudos.card.giftButton')}
            style={[styles.gift, { backgroundColor: colors.primary }]}
          >
            <CoinIcon size={15} />
            <Text style={[styles.giftText, { color: colors.onPrimary }]}>
              {t('kudos.card.gift')}
            </Text>
          </PressableScale>
        )}
      </View>
    </PressableScale>
  );
});

/** True when the message starts in Arabic script, so its lines end on the left. */
function rtlText(text: string): boolean {
  return /^[^A-Za-z؀-ۿ]*[؀-ۿ]/.test(text);
}

/**
 * Puts "…more" where the message's last line ends: the right for English, the left for
 * Arabic, whatever the app language. RN mirrors start/end and rows in RTL, so undo that here.
 */
function morePlacement(text: string): ViewStyle {
  const onRight = !rtlText(text);
  const appRtl = I18nManager.isRTL;
  const side: ViewStyle = onRight === appRtl ? { start: 0 } : { end: 0 };
  return { ...side, flexDirection: onRight !== appRtl ? 'row' : 'row-reverse' };
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl - 4, paddingTop: spacing.lg, overflow: 'hidden' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
  },
  pair: { width: 70, height: 44 },
  pairSecond: { position: 'absolute', start: 32, top: 4 },
  groupFaces: { width: 112, height: 44, justifyContent: 'center' },
  groupStack: { position: 'absolute', start: 34, top: 8 },
  headText: { flex: 1, minWidth: 0 },
  headline: { fontSize: 14, lineHeight: 19, textAlign: 'left' },
  bold: { fontWeight: typography.weight.bold },
  meta: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.lg,
    marginTop: 12,
  },
  coinBadge: {
    marginStart: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  coinBadgeText: { fontSize: 13, fontWeight: typography.weight.bold },
  messageBox: { marginTop: 10, marginHorizontal: spacing.lg },
  measure: { position: 'absolute', start: 0, end: 0, top: 0, opacity: 0 },
  message: { fontSize: 15, lineHeight: 22, textAlign: 'left' },
  more: { position: 'absolute', bottom: 0, alignItems: 'center' },
  moreText: { fontSize: 15, lineHeight: 22, fontWeight: typography.weight.bold },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: spacing.lg,
    paddingEnd: 10,
    paddingTop: 8,
    paddingBottom: 10,
  },
  chips: {
    flex: 1,
    minWidth: 0,
    height: 32,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
    overflow: 'hidden',
    paddingTop: 1,
  },
  moreChip: {
    height: 30,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  moreChipText: { fontSize: 12, fontWeight: typography.weight.bold },
  commentButton: {
    minWidth: 40,
    height: 44,
    paddingHorizontal: 8,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  commentCount: { fontSize: 13, fontWeight: typography.weight.bold },
  gift: {
    marginStart: 4,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  giftText: { fontSize: 13, fontWeight: typography.weight.bold },
});

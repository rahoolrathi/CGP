import { palette, radius, typography } from '@cgb/ui-tokens';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { Icon } from '../../../shared/ui/Icon';
import { PressableScale } from '../../../shared/ui/PressableScale';
import type { Colleague, KudosValue, ReactionSummary, StickerId } from '../data';
import { emojiEntry } from '../data/emoji';
import { compactCount } from '../data/logic';

const avatarColors = ['#A8264D', '#2F5D8A', '#8C6F12', '#3F6B4F', '#6A3D8A', '#5E0E26', '#7A4B2A'];

/** Stable colour per person, so the same colleague always looks the same. */
export function avatarColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return avatarColors[Math.abs(hash) % avatarColors.length] ?? palette.maroon500;
}

export function initialsOf(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export const firstName = (fullName: string) => fullName.split(' ')[0] ?? fullName;

interface AvatarProps {
  person: Colleague;
  size: number;
  /** Colour of a ring drawn around the avatar (e.g. the card background, or gold when chosen). */
  ring?: string;
  ringWidth?: number;
}

export function Avatar({ person, size, ring, ringWidth = 2 }: AvatarProps) {
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          backgroundColor: avatarColor(person.id),
          borderWidth: ring ? ringWidth : 0,
          borderColor: ring,
        },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text
        style={[styles.initials, { fontSize: Math.round(size * 0.34) }]}
        allowFontScaling={false}
      >
        {initialsOf(person.fullName)}
      </Text>
    </View>
  );
}

/** Gold coin drawn in SVG so it is crisp at any size. */
export function CoinIcon({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26" accessibilityElementsHidden>
      <Circle cx={13} cy={13} r={12} fill={palette.gold300} />
      <Circle cx={13} cy={13} r={8.5} fill="none" stroke={palette.gold500} strokeWidth={2} />
      <Path
        d="M15.6 10.2a3.6 3.6 0 1 0 0 5.6"
        fill="none"
        stroke={palette.gold700}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

interface StickerStyle {
  arabic: string;
  fg: string;
  bg: string;
  edge: string;
}

/** Qatar stickers: Arabic word stamps in brand-friendly colours. */
export const stickers: Record<StickerId, StickerStyle> = {
  shukran: { arabic: 'شكراً', fg: '#8A1538', bg: '#FBEFF3', edge: '#C9617F' },
  mabrook: { arabic: 'مبروك', fg: '#8C6F12', bg: '#FBF1D6', edge: '#C9A227' },
  yalla: { arabic: 'يلا!', fg: '#2F5D8A', bg: '#E8F0F8', edge: '#7FA3C7' },
  bravo: { arabic: 'برافو', fg: '#3F6B4F', bg: '#E8F3EC', edge: '#83B596' },
};

/** Message text with @mentions of known colleagues highlighted. */
export function MessageText({
  text,
  people,
  style,
  numberOfLines,
  onTextLayout,
}: {
  text: string;
  people: Colleague[];
  style: StyleProp<TextStyle>;
  numberOfLines?: number;
  onTextLayout?: TextProps['onTextLayout'];
}) {
  const { colors, scheme } = useTheme();
  const names = new Set(people.map((p) => firstName(p.fullName).toLowerCase()));
  const parts = text.split(/(@[A-Za-z\u0600-\u06FF-]+)/).filter(Boolean);

  return (
    <Text style={style} numberOfLines={numberOfLines} onTextLayout={onTextLayout}>
      {parts.map((part, index) =>
        part.startsWith('@') && names.has(part.slice(1).toLowerCase()) ? (
          <Text
            key={index}
            style={[
              styles.mention,
              {
                color: colors.primary,
                backgroundColor: scheme === 'dark' ? 'rgba(201,97,127,0.18)' : palette.maroon50,
              },
            ]}
          >
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}

/** "Just now", "12m", "3h", "Yesterday", "4d" – short enough for a card header. */
export function timeAgo(iso: string, t: TFunction, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return t('kudos.time.now');
  if (minutes < 60) return t('kudos.time.minutes', { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t('kudos.time.hours', { count: hours });
  const days = Math.round(hours / 24);
  return days === 1 ? t('kudos.time.yesterday') : t('kudos.time.days', { count: days });
}

interface AvatarStackProps {
  people: Colleague[];
  size: number;
  /** How many faces to draw before the "+N" bubble. */
  max?: number;
  /** How much each face overlaps the previous one. */
  overlap?: number;
  ring: string;
}

/** Overlapping faces with a "+N" bubble, used wherever a group is recognised. */
export function AvatarStack({ people, size, max = 3, overlap, ring }: AvatarStackProps) {
  const { colors } = useTheme();
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  const step = overlap ?? Math.round(size * 0.38);
  return (
    <View
      style={styles.stack}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {shown.map((person, index) => (
        <View key={person.id} style={{ marginStart: index === 0 ? 0 : -step, zIndex: index }}>
          <Avatar person={person} size={size} ring={ring} />
        </View>
      ))}
      {extra > 0 && (
        <View
          style={[
            styles.avatar,
            styles.more,
            {
              width: size,
              height: size,
              marginStart: -step,
              backgroundColor: colors.primary,
              borderColor: ring,
              zIndex: shown.length,
            },
          ]}
        >
          <Text
            style={[styles.initials, { fontSize: Math.round(size * 0.32) }]}
            allowFontScaling={false}
          >
            {`+${extra}`}
          </Text>
        </View>
      )}
    </View>
  );
}

interface ReactionChipProps {
  reaction: ReactionSummary;
  onPress: () => void;
  small?: boolean;
}

/** "👏 41" pill. Mine is tinted maroon; tapping adds or removes my reaction. */
export function ReactionChip({ reaction, onPress, small = false }: ReactionChipProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const name = emojiEntry(reaction.emoji)?.key;
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.88}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: reaction.mine }}
      accessibilityLabel={t(reaction.mine ? 'kudos.reactions.chipMine' : 'kudos.reactions.chip', {
        name: name ? t(`kudos.emoji.${name}`) : reaction.emoji,
        count: reaction.count,
      })}
      style={[
        small ? styles.chipSmall : styles.chip,
        reaction.mine
          ? {
              backgroundColor: dark ? 'rgba(201,97,127,0.18)' : palette.maroon50,
              borderColor: palette.maroon300,
            }
          : {
              backgroundColor: colors.surface,
              borderColor: dark ? colors.border : palette.neutral100,
            },
      ]}
    >
      <Text style={small ? styles.chipEmojiSmall : styles.chipEmoji} allowFontScaling={false}>
        {reaction.emoji}
      </Text>
      <Text
        style={[styles.chipCount, { color: reaction.mine ? colors.primary : colors.textSecondary }]}
      >
        {compactCount(reaction.count)}
      </Text>
    </PressableScale>
  );
}

/** Round icon button that opens the emoji picker. */
export function AddReactionButton({
  onPress,
  label,
  size = 44,
  iconSize = 20,
}: {
  onPress: () => void;
  label: string;
  size?: number;
  iconSize?: number;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.88}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.iconButton, { width: size, height: size }]}
    >
      <Icon name="smilePlus" color={colors.textSecondary} size={iconSize} />
    </PressableScale>
  );
}

/** Small tilted stamp of a Qatar sticker, for cards where space is tight. */
export function StickerStamp({ id, large = false }: { id: StickerId; large?: boolean }) {
  const { t } = useTranslation();
  const sticker = stickers[id];
  return (
    <View
      style={[
        large ? styles.stampLarge : styles.stamp,
        { backgroundColor: sticker.bg, borderColor: sticker.edge },
      ]}
      accessible
      accessibilityLabel={t('kudos.card.sticker', { name: t(`kudos.stickers.${id}`) })}
    >
      <Text style={[large ? styles.stampArabicLarge : styles.stampArabic, { color: sticker.fg }]}>
        {sticker.arabic}
      </Text>
      {large && (
        <Text style={[styles.stampLatin, { color: sticker.fg }]}>{t(`kudos.stickers.${id}`)}</Text>
      )}
    </View>
  );
}

/** "★ Teamwork" tag for the company value a kudos recognises. */
export function ValueTag({ value }: { value: KudosValue }) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const fg = dark ? colors.onHero : colors.primary;
  return (
    <View
      style={[styles.valueTag, { backgroundColor: dark ? colors.primaryMuted : palette.maroon50 }]}
    >
      <Icon name="star" color={fg} size={13} strokeWidth={2.2} />
      <Text style={[styles.valueText, { color: fg }]} numberOfLines={1}>
        {t(`kudos.values.${value}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  initials: { color: palette.neutral0, fontWeight: typography.weight.bold },
  mention: { fontWeight: typography.weight.bold },
  stack: { flexDirection: 'row', alignItems: 'center' },
  more: { borderWidth: 2 },
  chip: {
    height: 30,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chipSmall: {
    height: 26,
    paddingHorizontal: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  chipEmoji: { fontSize: 14 },
  chipEmojiSmall: { fontSize: 12 },
  chipCount: { fontSize: 12, fontWeight: typography.weight.bold, fontVariant: ['tabular-nums'] },
  iconButton: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stamp: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 2,
    borderStyle: 'dashed',
    justifyContent: 'center',
    transform: [{ rotate: '-5deg' }],
  },
  stampArabic: { fontSize: 15, fontWeight: typography.weight.bold },
  stampLarge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 3,
    borderStyle: 'dashed',
    alignItems: 'center',
    transform: [{ rotate: '-4deg' }],
  },
  stampArabicLarge: { fontSize: 26, lineHeight: 34, fontWeight: typography.weight.bold },
  stampLatin: { fontSize: 11, fontWeight: typography.weight.heavy, letterSpacing: 1.5 },
  valueTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    flexShrink: 1,
  },
  valueText: { fontSize: 12, fontWeight: typography.weight.bold },
});

import { palette, typography } from '@cgb/ui-tokens';
import type { TFunction } from 'i18next';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import type { Colleague, StickerId } from '../data';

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
}: {
  text: string;
  people: Colleague[];
  style: StyleProp<TextStyle>;
}) {
  const { colors, scheme } = useTheme();
  const names = new Set(people.map((p) => firstName(p.fullName).toLowerCase()));
  const parts = text.split(/(@[A-Za-z\u0600-\u06FF-]+)/).filter(Boolean);

  return (
    <Text style={style}>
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

const styles = StyleSheet.create({
  avatar: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  initials: { color: palette.neutral0, fontWeight: typography.weight.bold },
  mention: { fontWeight: typography.weight.bold },
});

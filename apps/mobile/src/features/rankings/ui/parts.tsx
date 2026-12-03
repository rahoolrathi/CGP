import { palette, typography } from '@cgb/ui-tokens';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../../../shared/theme/ThemeProvider';
import { avatarColor, initialsOf } from '../../../shared/ui/avatar';
import type { RankedPerson } from '../data/model';

const EYE_OFF = [
  'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49',
  'M14.084 14.158a3 3 0 0 1-4.242-4.242',
  'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143',
  'm2 2 20 20',
];

export function EyeOff({ size, color }: { size: number; color: string }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
    >
      {EYE_OFF.map((d) => (
        <Path key={d} d={d} />
      ))}
    </Svg>
  );
}

/** Initials avatar, or an eye-off disc for a colleague who hides their steps. */
export function PersonAvatar({
  person,
  size,
  ring,
}: {
  person: RankedPerson | null;
  size: number;
  ring?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          backgroundColor: person ? avatarColor(person.id) : colors.surfaceMuted,
          borderWidth: ring ? 3 : 0,
          borderColor: ring,
        },
      ]}
    >
      {person ? (
        <Text
          allowFontScaling={false}
          style={[styles.initials, { fontSize: Math.round(size * 0.34) }]}
        >
          {initialsOf(person.fullName)}
        </Text>
      ) : (
        <EyeOff size={Math.round(size * 0.45)} color={colors.textSecondary} />
      )}
    </View>
  );
}

const tiles: Record<string, string> = {
  fin: palette.maroon500,
  ops: '#2F5D8A',
  it: '#3F6B4F',
  hr: '#7A4B2A',
  mkt: '#6A3D8A',
  risk: '#45535F',
  retail: palette.gold700,
  treasury: '#1F6B6B',
};

export function DepartmentTile({
  id,
  shortName,
  size,
}: {
  id: string;
  shortName: string;
  size: number;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: tiles[id] ?? avatarColor(id),
        },
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[styles.initials, { fontSize: Math.round(size * 0.32) }]}
      >
        {shortName}
      </Text>
    </View>
  );
}

/** Up or down arrow with the number of places moved, or a dash when unchanged. */
export function Movement({ move, pill = false }: { move: number | null; pill?: boolean }) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const dark = scheme === 'dark';
  const up = (move ?? 0) > 0;
  const down = (move ?? 0) < 0;
  const color = up ? colors.success : down ? colors.danger : colors.textSecondary;
  const background = up
    ? dark
      ? 'rgba(95,179,131,0.16)'
      : '#E3F2E8'
    : down
      ? dark
        ? 'rgba(239,107,107,0.16)'
        : '#FBE7E6'
      : colors.surfaceMuted;
  const label = move === null ? t('rankings.move.new') : up || down ? String(Math.abs(move)) : '–';
  return (
    <View
      style={[styles.move, pill && [styles.movePill, { backgroundColor: background }]]}
      accessibilityLabel={
        move === null
          ? t('rankings.move.new')
          : up
            ? t('rankings.move.upA11y', { count: move })
            : down
              ? t('rankings.move.downA11y', { count: -move })
              : t('rankings.move.sameA11y')
      }
      accessible
    >
      {(up || down) && (
        <Svg width={8} height={8} viewBox="0 0 24 24" style={down ? styles.flipY : undefined}>
          <Path d="M12 4l9 12H3z" fill={color} />
        </Svg>
      )}
      <Text style={[styles.moveText, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: palette.neutral0, fontWeight: typography.weight.heavy },
  move: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  movePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  moveText: { fontSize: 11, fontWeight: typography.weight.bold },
  flipY: { transform: [{ rotate: '180deg' }] },
});

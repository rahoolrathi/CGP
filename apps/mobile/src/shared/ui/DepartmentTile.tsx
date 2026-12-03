import { palette, typography } from '@cgb/ui-tokens';
import { StyleSheet, Text, View } from 'react-native';
import { avatarColor } from './avatar';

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

/** Rounded square with a department's short name, in its own colour. */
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
      <Text allowFontScaling={false} style={[styles.text, { fontSize: Math.round(size * 0.32) }]}>
        {shortName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
  text: { color: palette.neutral0, fontWeight: typography.weight.heavy },
});

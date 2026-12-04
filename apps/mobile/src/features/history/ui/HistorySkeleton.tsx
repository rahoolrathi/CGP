import { palette, radius, spacing } from '@cgb/ui-tokens';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Bone, BoneCard, Skeleton } from '../../../shared/ui/Skeleton';

/** History while it loads: streak card, month calendar, then the activity chart. */
export function HistorySkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <Skeleton style={style}>
      <View style={styles.streak}>
        <View style={styles.row}>
          <Bone w={52} h={52} r={16} onDark />
          <View style={styles.lines}>
            <Bone w="40%" h={22} onDark />
            <Bone w="55%" h={11} onDark />
          </View>
        </View>
        <View style={styles.dots}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <Bone key={i} h={28} circle onDark />
          ))}
        </View>
        <Bone h={8} r={4} onDark />
      </View>

      <BoneCard>
        <View style={styles.between}>
          <Bone w={36} h={36} circle />
          <Bone w="38%" h={16} />
          <Bone w={36} h={36} circle />
        </View>
        {[0, 1, 2, 3, 4].map((week) => (
          <View key={week} style={styles.week}>
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <Bone key={d} h={34} circle />
            ))}
          </View>
        ))}
      </BoneCard>

      <BoneCard>
        <Bone h={36} r={18} />
        <View style={styles.bars}>
          {[0.55, 0.8, 0.4, 0.95, 0.65, 0.3, 0.7].map((v, i) => (
            <Bone key={i} w={22} h={Math.round(120 * v)} r={8} />
          ))}
        </View>
      </BoneCard>
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  streak: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.lg,
    backgroundColor: palette.maroon500,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  lines: { flex: 1, gap: 8 },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  bars: {
    height: 130,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
});

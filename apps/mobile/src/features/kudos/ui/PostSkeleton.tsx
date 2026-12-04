import { radius, spacing } from '@cgb/ui-tokens';
import { StyleSheet, View } from 'react-native';
import { Bone, BoneCard, Skeleton } from '../../../shared/ui/Skeleton';

/** One kudos card while loading: sender row, message, value tag, then reactions. */
export function PostCardSkeleton() {
  return (
    <BoneCard style={styles.card}>
      <View style={styles.head}>
        <Bone h={44} circle />
        <View style={styles.lines}>
          <Bone w="65%" h={13} />
          <Bone w="30%" h={10} />
        </View>
      </View>
      <Bone w="92%" h={12} />
      <Bone w="78%" h={12} />
      <Bone w={96} h={26} r={13} />
      <View style={styles.reactions}>
        <Bone w={58} h={32} r={16} />
        <Bone w={58} h={32} r={16} />
        <Bone w={40} h={32} r={16} />
      </View>
    </BoneCard>
  );
}

/** The wall while it loads: a few cards in the same shape as real posts. */
export function WallSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Skeleton style={styles.wall}>
      {Array.from({ length: count }, (_, i) => (
        <PostCardSkeleton key={i} />
      ))}
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  wall: { gap: 14 },
  card: { borderRadius: radius.xl - 4, padding: spacing.lg, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lines: { flex: 1, gap: 8 },
  reactions: { flexDirection: 'row', gap: 8, marginTop: 2 },
});

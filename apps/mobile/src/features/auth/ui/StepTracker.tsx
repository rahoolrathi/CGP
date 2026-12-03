import { palette, radius } from '@cgb/ui-tokens';
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../../shared/ui/Icon';

/** Three icon steps on the maroon header: gold when done, white for the current one. */
export function StepTracker({ icons, current }: { icons: IconName[]; current: number }) {
  return (
    <View style={styles.row} accessible={false}>
      {icons.map((icon, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <Fragment key={i}>
            {i > 0 && (
              <View
                style={[
                  styles.line,
                  { backgroundColor: i <= current ? palette.gold300 : 'rgba(255,255,255,0.25)' },
                ]}
              />
            )}
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: done
                    ? palette.gold300
                    : now
                      ? palette.neutral0
                      : 'rgba(255,255,255,0.08)',
                  borderColor: done
                    ? palette.gold300
                    : now
                      ? palette.neutral0
                      : 'rgba(255,255,255,0.3)',
                  boxShadow: now ? '0 0 0 5px rgba(255,255,255,0.16)' : undefined,
                },
              ]}
            >
              <Icon
                name={done ? 'tick' : icon}
                size={18}
                strokeWidth={done ? 3 : 2.2}
                color={done ? palette.maroon700 : now ? palette.maroon500 : 'rgba(255,255,255,0.7)'}
              />
            </View>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  line: { flex: 1, height: 2, borderRadius: 1, marginHorizontal: 6 },
  dot: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

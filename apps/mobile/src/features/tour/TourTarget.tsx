import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { tourRef } from './tourStore';

/** Wraps a block so a tour can spotlight it. */
export function TourTarget({
  id,
  style,
  children,
}: {
  id: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View ref={tourRef(id)} collapsable={false} style={style}>
      {children}
    </View>
  );
}

import type { ColorValue } from 'react-native';
import { BrandLoader } from './BrandLoader';

/** Inline busy indicator for buttons: the app mark's two steps walking, in `color`. */
export function Spinner({ color, size = 20 }: { color: ColorValue; size?: number }) {
  return <BrandLoader variant="mark" color={color} size={Math.round(size * 1.2)} label={false} />;
}

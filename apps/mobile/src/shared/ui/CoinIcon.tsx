import { palette } from '@cgb/ui-tokens';
import Svg, { Circle, Path } from 'react-native-svg';

/** The gold CGB coin. Decorative: always pair it with text that says the amount. */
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

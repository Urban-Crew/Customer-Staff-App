import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '@ub/ui';

// Head is a r=48 circle at (100,80); the sides are its tangents down to a softly rounded tip.
const PIN_PATH = 'M61.6 108.8A48 48 0 1 1 138.4 108.8L105.8 152.3Q100 160 94.2 152.3Z';

/** Four-point sparkle centred on (x, y); a same-colour round-join stroke softens the tips. */
const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

/**
 * Decorative, rounded map-pin illustration (soft map blob, gradient pin, sparkles).
 * Scales down to fit its parent when there is less than `size` room.
 */
export function LocationPinIllustration({ size = 180 }: { size?: number }) {
  const { colors } = useTheme();

  return (
    <View
      accessible={false}
      aria-hidden
      style={{ width: size, maxWidth: '100%', maxHeight: '100%', aspectRatio: 1 }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 200 200">
        <Defs>
          <LinearGradient id="locationPinFill" x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor={colors.accent} />
            <Stop offset="0.75" stopColor={colors.error} />
          </LinearGradient>
        </Defs>

        <Circle cx={100} cy={98} r={80} fill={colors.success} opacity={0.1} />
        <Path
          d="M26 140C38 166 54 174 68 171"
          fill="none"
          stroke={colors.success}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray="0.1 10"
          opacity={0.6}
        />
        <Ellipse cx={100} cy={170} rx={30} ry={7} fill={colors.ink} opacity={0.1} />

        <Path d={PIN_PATH} fill="url(#locationPinFill)" />
        <Ellipse
          cx={80}
          cy={58}
          rx={12}
          ry={7}
          fill={colors.surface}
          opacity={0.45}
          transform="rotate(-35 80 58)"
        />
        <Circle cx={100} cy={80} r={19} fill={colors.surface} />

        <Path
          d={sparkle(160, 46, 11)}
          fill={colors.accent}
          stroke={colors.accent}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Path
          d={sparkle(40, 64, 7)}
          fill={colors.success}
          stroke={colors.success}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <Circle cx={158} cy={124} r={4.5} fill={colors.error} opacity={0.55} />
        <Circle cx={48} cy={108} r={3.5} fill={colors.accent} />
      </Svg>
    </View>
  );
}

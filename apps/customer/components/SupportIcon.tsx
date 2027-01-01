import Svg, { Path, Rect } from 'react-native-svg';

export function SupportIcon({ color, size = 26 }: { color: string; size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M4 15v-2a10 10 0 0 1 20 0v2" />
      <Path d="M8 12H6a3 3 0 0 0-3 3v2a3 3 0 0 0 3 3h2zM20 12h2a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3h-2z" />
      <Path d="M23 20c0 3-2.5 4-6.5 4" />
      <Rect x={11.5} y={22.3} width={5.5} height={3.4} rx={1.7} fill={color} stroke="none" />
    </Svg>
  );
}

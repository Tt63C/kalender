/** Diagonal stripes in the area color behind option appointments (PROMPT.md §7.14). */
import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';

const GAP = 7;

export function Hatch({ color }: { color: string }) {
  const id = `hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" width={GAP} height={GAP} patternTransform="rotate(45)">
          <Line x1={0} y1={0} x2={0} y2={GAP} stroke={color} strokeWidth={2.5} strokeOpacity={0.35} />
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

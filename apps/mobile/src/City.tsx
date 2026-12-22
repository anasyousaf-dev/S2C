import { memo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Path, Rect, Circle, G } from 'react-native-svg';
import { Maximize2, Minimize2 } from 'lucide-react-native';
import { mock } from './store';
import { dark, city } from './theme';
import { T, useTheme } from './ui';

type Scene = 'pickup' | 'rider' | 'search' | 'route';
const streets = Array.from(
  { length: 39 },
  (_, i) => 'M' + (i * 21 - 230) + ' -330v900M-300 ' + (i * 16 - 200) + 'h980',
).join('');
const avenue =
  'M-75 55 85 125 Q105 135 123 126L255 51Q268 44 285 49L486 110M83 -80 186 92 292 306M-40 250 122 165 208 136Q237 126 263 138L448 224M-36 18 155 27Q175 28 190 18L345 -71M321 -50 280 48 246 130 195 294';
const route = 'M81 123 96 130Q105 135 123 126L255 51Q268 44 285 49L310 57';
export const MapArt = memo(function MapArt({
  centerPickup = false,
  scene,
  progress,
  night,
}: {
  centerPickup?: boolean;
  scene: Scene;
  progress: number;
  night: boolean;
}) {
  const a = night ? city.night : city.day;
  const riderX = progress === 0 ? 111 : progress === 1 ? 189 : 277,
    riderY = progress === 0 ? 131 : progress === 1 ? 89 : 48;
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 390 205"
      preserveAspectRatio="xMidYMid meet"
    >
      <Rect x="-400" y="-400" width={1200} height={1050} fill={a.land} />
      <G transform="rotate(-28 195 102)">
        <Path d={streets} stroke={a.block} strokeWidth={9} fill="none" />
        <Path d={streets} stroke={a.street} strokeWidth={3} fill="none" />
      </G>
      <Path
        d="M-20 24 34 5 58 55 2 77ZM297 124 350 98 382 163 325 190ZM76 174 112 157 132 194 90 213ZM183 -26 224 -40 242 7 197 26Z"
        fill={a.park}
      />
      <Path
        d="M-20 -55C95 8 56 66 186 154S340 178 380 307"
        stroke={a.water}
        strokeWidth={13}
        fill="none"
      />
      <Path d={avenue} stroke={a.edge} strokeWidth={10} fill="none" />
      <Path d={avenue} stroke={a.artery} strokeWidth={7} fill="none" />
      {[
        [186, 91],
        [208, 136],
        [281, 48],
      ].map(([x, y]) => (
        <Circle
          key={x}
          cx={x}
          cy={y}
          r={8}
          stroke={a.artery}
          strokeWidth={5}
          fill={a.park}
        />
      ))}
      {scene === 'route' ? (
        <>
          <Path
            d={route}
            stroke="#FFFFFF"
            strokeWidth={9}
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d={route}
            stroke={a.route}
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
          />
          <Circle
            cx={81}
            cy={123}
            r={8}
            fill="#FFFFFF"
            stroke="#006B59"
            strokeWidth={5}
          />
          <G transform="translate(310 57)">
            <Path
              d="M0 0C-4 -6 -15 -14 -15 -24a15 15 0 1 1 30 0C15 -14 4 -6 0 0Z"
              fill="#0B2133"
              stroke="#FFFFFF"
              strokeWidth={2}
            />
            <Circle cy={-24} r={5} fill="#62EAC2" />
          </G>
        </>
      ) : (
        <>
          {[28, 50, 72].map((r) => (
            <Circle
              key={r}
              cx={195}
              cy={centerPickup ? 129 : 95}
              r={r}
              fill={a.route}
              fillOpacity={0.06}
              stroke={a.route}
              strokeOpacity={0.25}
            />
          ))}
          {scene !== 'rider' && (
            <G
              transform={
                centerPickup ? 'translate(195 129)' : 'translate(195 95)'
              }
            >
              <Circle r={6} fill="#0B2133" opacity={0.25} />
              <Path
                d="M0 0C-6 -9 -21 -20 -21 -32a21 21 0 1 1 42 0C21 -20 6 -9 0 0Z"
                stroke="#FFFFFF"
                strokeWidth={2.5}
                fill="#006B59"
              />
              <Path
                d="m-10 -37 10-5 10 5v11l-10 5-10-5Zm0 0 10 5 10-5M0 -32v11"
                fill="none"
                stroke="#FFFFFF"
                strokeLinejoin="round"
                strokeWidth={2}
              />
            </G>
          )}
        </>
      )}
      {(scene === 'rider' || (scene === 'route' && progress >= 0)) && (
        <G
          transform={
            scene === 'rider'
              ? 'translate(195 95)'
              : 'translate(' + riderX + ' ' + riderY + ')'
          }
        >
          <Circle r={16} fill="#0B2133" stroke="#FFFFFF" strokeWidth={3} />
          <Path d="M-8 7 6 -9 7 10 0 5Z" fill="#62EAC2" />
        </G>
      )}
    </Svg>
  );
});
export function City({
  scene = 'pickup',
  progress = -1,
  compact = false,
}: {
  scene?: Scene;
  progress?: number;
  compact?: boolean;
}) {
  const c = useTheme(),
    [expanded, set] = useState(false),
    { width, height } = useWindowDimensions();
  if (!mock) return null;
  const Icon = expanded ? Minimize2 : Maximize2;
  return (
    <View
      style={{
        borderRadius: 26,
        overflow: 'hidden',
        backgroundColor: c.secondary,
      }}
    >
      <View
        style={{
          height: expanded
            ? Math.min(440, height * 0.56)
            : compact
              ? 154
              : Math.min(270, Math.max(190, width * 0.55)),
          overflow: 'hidden',
        }}
      >
        <View
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
          accessible
          accessibilityLabel="Illustrative map, simulated locations only"
        >
          <MapArt scene={scene} night={c === dark} progress={progress} />
        </View>
        <View
          style={{
            position: 'absolute',
            top: 12,
            start: 12,
            backgroundColor: c.surface,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 20,
          }}
        >
          <T size={13} bold>
            Demo map
          </T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse map' : 'Expand map'}
          accessibilityState={{ expanded }}
          onPress={() => set(!expanded)}
          style={({ pressed }) => ({
            position: 'absolute',
            end: 12,
            bottom: 24,
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? c.tint : c.surface,
          })}
        >
          <Icon size={20} color={c.text} />
        </Pressable>
      </View>
    </View>
  );
}

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';

import { useTheme } from '@/constants/theme';

const SIZE = 64;
const CENTER = SIZE / 2;
const CARDINALS: { label: string; deg: number }[] = [
  { label: 'N', deg: 0 },
  { label: 'E', deg: 90 },
  { label: 'S', deg: 180 },
  { label: 'W', deg: 270 },
];

export default function Compass() {
  const [heading, setHeading] = useState(0);
  const theme = useTheme();

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;

    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') return;
      subscription = await Location.watchHeadingAsync((h) => {
        if (!cancelled) setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading);
      });
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);

  const dialColor = theme.mode === 'dark' ? 'rgba(28,28,30,0.9)' : 'rgba(255,255,255,0.92)';
  const tickColor = theme.textMuted;
  const faceBorder = theme.border;

  return (
    <View style={styles.container}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <Circle cx={CENTER} cy={CENTER} r={CENTER - 2} fill={dialColor} stroke={faceBorder} strokeWidth={1.5} />

        {/* Dial (ticks + cardinal letters) rotates opposite to heading, like a real compass.
            Kept near the rim (radius ~22-29) so there's a clear gap before the fixed
            center indicator below. */}
        <G rotation={-heading} origin={`${CENTER}, ${CENTER}`}>
          {CARDINALS.map(({ label, deg }) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const tickOuter = CENTER - 4;
            const tickInner = CENTER - 8;
            const labelR = CENTER - 13;
            return (
              <G key={label}>
                <Line
                  x1={CENTER + tickOuter * Math.cos(rad)}
                  y1={CENTER + tickOuter * Math.sin(rad)}
                  x2={CENTER + tickInner * Math.cos(rad)}
                  y2={CENTER + tickInner * Math.sin(rad)}
                  stroke={tickColor}
                  strokeWidth={1.5}
                />
                <SvgText
                  x={CENTER + labelR * Math.cos(rad)}
                  y={CENTER + labelR * Math.sin(rad) + 4}
                  fontSize={11}
                  fontWeight="700"
                  fill={label === 'N' ? '#FF3B30' : tickColor}
                  textAnchor="middle"
                >
                  {label}
                </SvgText>
              </G>
            );
          })}
        </G>

        {/* Fixed indicator: a short pointer near the center only (radius <= 9), always
            pointing "up" (the direction the phone/map is facing) - kept well inside the
            letter ring (radius ~19) so it never crowds the cardinal labels. */}
        <Path d={`M ${CENTER} ${CENTER - 9} L ${CENTER - 3.5} ${CENTER - 1} L ${CENTER + 3.5} ${CENTER - 1} Z`} fill="#FF3B30" />
        <Circle cx={CENTER} cy={CENTER} r={2} fill={tickColor} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: SIZE,
    height: SIZE,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
});

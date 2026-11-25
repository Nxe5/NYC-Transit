import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/constants/theme';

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

  return (
    <View style={[styles.container, { backgroundColor: theme.mode === 'dark' ? 'rgba(28,28,30,0.85)' : 'rgba(255,255,255,0.9)' }]}>
      <Svg width={28} height={28} viewBox="0 0 24 24" style={{ transform: [{ rotate: `${-heading}deg` }] }}>
        <Path d="M12 2 L16 12 L12 22 L8 12 Z" fill={theme.textMuted} />
        <Path d="M12 2 L16 12 L12 11 Z" fill="#FF3B30" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 16,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});

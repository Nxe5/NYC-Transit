import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import Svg, { Path } from 'react-native-svg';

export default function Compass() {
  const [heading, setHeading] = useState(0);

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
    <View style={styles.container}>
      <Svg width={28} height={28} viewBox="0 0 24 24" style={{ transform: [{ rotate: `${-heading}deg` }] }}>
        <Path d="M12 2 L16 12 L12 22 L8 12 Z" fill="#8E8E93" />
        <Path d="M12 2 L16 12 L12 11 Z" fill="#FF3B30" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 56,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(28,28,30,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});

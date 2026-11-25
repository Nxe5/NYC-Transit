import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

export type UserLocationState = {
  coords: { latitude: number; longitude: number } | null;
  status: 'idle' | 'requesting' | 'granted' | 'denied';
  error: string | null;
};

export function useUserLocation() {
  const [state, setState] = useState<UserLocationState>({ coords: null, status: 'idle', error: null });

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;

    (async () => {
      setState((s) => ({ ...s, status: 'requesting' }));
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (status !== 'granted') {
        setState({ coords: null, status: 'denied', error: 'Location permission denied' });
        return;
      }
      setState((s) => ({ ...s, status: 'granted' }));

      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 15 },
        (loc) => {
          setState({
            coords: { latitude: loc.coords.latitude, longitude: loc.coords.longitude },
            status: 'granted',
            error: null,
          });
        }
      );
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);

  return state;
}

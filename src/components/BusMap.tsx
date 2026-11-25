import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Geojson, Marker, type Region } from 'react-native-maps';
import type { FeatureCollection, LineString } from 'geojson';

import busLinesGeoJson from '@/assets/gtfs-static/bus-lines.json';
import { busStops, type BusStopProperties } from '@/data/busStops';
export type { BusStopProperties };
import StationMarker from '@/components/StationMarker';
import Compass from '@/components/Compass';
import { useTheme } from '@/constants/theme';

const NYC_REGION: Region = {
  latitude: 40.7128,
  longitude: -74.006,
  latitudeDelta: 0.35,
  longitudeDelta: 0.35,
};

// With ~13.5k stops city-wide (vs. subway's ~440), always mounting every stop as a
// native Marker would hurt performance. Instead: route lines always render (cheap,
// deduped polylines), but stop circles only render once zoomed in reasonably AND
// only for stops within the current visible region (viewport filtering) - so the
// on-screen marker count stays bounded regardless of city-wide total.
const STOPS_VISIBLE_BELOW_DELTA = 0.06;

const lines = busLinesGeoJson as FeatureCollection<LineString>;

function tierForDelta(delta: number) {
  if (delta > 0.02) return { size: 10, simple: true };
  return { size: 16, simple: false };
}

export type BusMapHandle = { goToUserLocation: () => void };

type Props = {
  selectedStopIds: Set<string>;
  onToggleStation: (stop: BusStopProperties) => void;
  userCoords: { latitude: number; longitude: number } | null;
};

const BusMap = forwardRef<BusMapHandle, Props>(function BusMap({ selectedStopIds, onToggleStation, userCoords }, ref) {
  const theme = useTheme();
  const [region, setRegion] = useState<Region>(NYC_REGION);
  const mapRef = useRef<MapView>(null);

  useImperativeHandle(ref, () => ({
    goToUserLocation: () => {
      if (!userCoords) return;
      mapRef.current?.animateToRegion({ ...userCoords, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 500);
    },
  }));

  const tier = tierForDelta(region.latitudeDelta);

  const visibleStops = useMemo(() => {
    if (region.latitudeDelta > STOPS_VISIBLE_BELOW_DELTA) return [];
    const latMin = region.latitude - region.latitudeDelta / 2;
    const latMax = region.latitude + region.latitudeDelta / 2;
    const lonMin = region.longitude - region.longitudeDelta / 2;
    const lonMax = region.longitude + region.longitudeDelta / 2;
    return busStops.filter((s) => {
      const [lon, lat] = s.geometry.coordinates;
      return lat >= latMin && lat <= latMax && lon >= lonMin && lon <= lonMax;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region.latitude, region.longitude, region.latitudeDelta, region.longitudeDelta]);

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={NYC_REGION}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        userInterfaceStyle={theme.mode}
        onRegionChangeComplete={setRegion}
      >
        <Geojson geojson={lines} strokeWidth={2} />
        {visibleStops.map((stop) => {
          const [lon, lat] = stop.geometry.coordinates;
          const selected = selectedStopIds.has(stop.properties.stopId);
          return (
            <Marker
              key={`${stop.properties.stopId}-${selected}-${tier.size}`}
              coordinate={{ latitude: lat, longitude: lon }}
              title={stop.properties.name}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
              onPress={() => onToggleStation(stop.properties)}
            >
              <StationMarker
                routes={stop.properties.routes}
                selected={selected}
                size={tier.size}
                simple={tier.simple}
                outlineColor={theme.mapMarkerOutline}
              />
            </Marker>
          );
        })}
      </MapView>
      <Compass />
    </View>
  );
});

export default BusMap;

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
});

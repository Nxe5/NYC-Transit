import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Geojson, Marker, type Region } from 'react-native-maps';
import type { FeatureCollection, LineString } from 'geojson';

import linesGeoJson from '@/assets/gtfs-static/subway-lines.json';
import { subwayStations, type StationProperties } from '@/data/subwayStations';
export type { StationProperties };
import StationMarker from '@/components/StationMarker';
import Compass from '@/components/Compass';
import { useTheme } from '@/constants/theme';

const NYC_REGION: Region = {
  latitude: 40.7128,
  longitude: -74.006,
  latitudeDelta: 0.35,
  longitudeDelta: 0.35,
};

const lines = linesGeoJson as FeatureCollection<LineString>;

// Zoomed out (whole-city view, large latitudeDelta) -> tiny plain dots so the map
// isn't cluttered. Zoomed in (street level, small latitudeDelta) -> larger circles
// with per-route interchange wedges.
function tierForDelta(delta: number) {
  if (delta > 0.15) return { size: 5, simple: true };
  if (delta > 0.05) return { size: 8, simple: true };
  if (delta > 0.015) return { size: 13, simple: false };
  return { size: 20, simple: false };
}

export type SubwayMapHandle = { goToUserLocation: () => void };

type Props = {
  selectedStopIds: Set<string>;
  onToggleStation: (station: StationProperties) => void;
  userCoords: { latitude: number; longitude: number } | null;
};

const SubwayMap = forwardRef<SubwayMapHandle, Props>(function SubwayMap({ selectedStopIds, onToggleStation, userCoords }, ref) {
  const theme = useTheme();
  const stationMarkers = useMemo(() => subwayStations, []);
  const [tier, setTier] = useState(() => tierForDelta(NYC_REGION.latitudeDelta));
  const mapRef = useRef<MapView>(null);

  useImperativeHandle(ref, () => ({
    goToUserLocation: () => {
      if (!userCoords) return;
      mapRef.current?.animateToRegion({ ...userCoords, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 500);
    },
  }));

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
        onRegionChangeComplete={(region) => setTier(tierForDelta(region.latitudeDelta))}
      >
        <Geojson geojson={lines} strokeWidth={3} />
        {stationMarkers.map((station) => {
          const [lon, lat] = station.geometry.coordinates;
          const selected = selectedStopIds.has(station.properties.stopId);
          return (
            <Marker
              key={`${station.properties.stopId}-${selected}-${tier.size}`}
              coordinate={{ latitude: lat, longitude: lon }}
              title={station.properties.name}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
              onPress={() => onToggleStation(station.properties)}
            >
              <StationMarker
                routes={station.properties.routes}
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

export default SubwayMap;

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
});

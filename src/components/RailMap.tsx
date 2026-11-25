import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Geojson, Marker, type Region } from 'react-native-maps';
import type { FeatureCollection, LineString } from 'geojson';

import railLinesGeoJson from '@/assets/gtfs-static/rail-lines.json';
import { railStations, type RailStationProperties } from '@/data/railStations';
export type { RailStationProperties };
import StationMarker from '@/components/StationMarker';
import Compass from '@/components/Compass';
import { useTheme } from '@/constants/theme';

// LIRR/MNR span well beyond the five boroughs (Montauk, New Haven, Poughkeepsie) -
// a wider initial region than the subway's.
const NYC_METRO_REGION: Region = {
  latitude: 40.85,
  longitude: -73.6,
  latitudeDelta: 1.4,
  longitudeDelta: 1.4,
};

const lines = railLinesGeoJson as FeatureCollection<LineString>;

function tierForDelta(delta: number) {
  if (delta > 0.5) return { size: 5, simple: true };
  if (delta > 0.15) return { size: 8, simple: true };
  if (delta > 0.05) return { size: 13, simple: false };
  return { size: 20, simple: false };
}

export type RailMapHandle = { goToUserLocation: () => void };

type Props = {
  selectedStopIds: Set<string>;
  onToggleStation: (station: RailStationProperties) => void;
  userCoords: { latitude: number; longitude: number } | null;
};

const RailMap = forwardRef<RailMapHandle, Props>(function RailMap({ selectedStopIds, onToggleStation, userCoords }, ref) {
  const theme = useTheme();
  const stationMarkers = useMemo(() => railStations, []);
  const [tier, setTier] = useState(() => tierForDelta(NYC_METRO_REGION.latitudeDelta));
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
        initialRegion={NYC_METRO_REGION}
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

export default RailMap;

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
});

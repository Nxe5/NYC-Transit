import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Geojson, Marker, type Region } from 'react-native-maps';
import type { FeatureCollection, LineString, Point } from 'geojson';

import linesGeoJson from '@/assets/gtfs-static/subway-lines.json';
import stationsGeoJson from '@/assets/gtfs-static/subway-stations.json';

const NYC_REGION: Region = {
  latitude: 40.7128,
  longitude: -74.006,
  latitudeDelta: 0.35,
  longitudeDelta: 0.35,
};

type StationProperties = { stopId: string; name: string };
type StationFeature = { type: 'Feature'; geometry: Point; properties: StationProperties };

const stations = (stationsGeoJson as FeatureCollection<Point, StationProperties>).features as StationFeature[];
const lines = linesGeoJson as FeatureCollection<LineString>;

type Props = {
  selectedStopIds: Set<string>;
  onToggleStation: (station: StationProperties) => void;
};

export default function SubwayMap({ selectedStopIds, onToggleStation }: Props) {
  // Cheap zoom-based thinning: with 496 stations always mounted as native Markers,
  // render all of them (Expo Go/dev perf is fine at this count) but keep the list
  // memoized so re-renders from selection changes don't reprocess the GeoJSON.
  const stationMarkers = useMemo(() => stations, []);

  return (
    <View style={styles.container}>
      <MapView style={styles.map} initialRegion={NYC_REGION} showsUserLocation showsMyLocationButton>
        <Geojson geojson={lines} strokeWidth={3} />
        {stationMarkers.map((station) => {
          const [lon, lat] = station.geometry.coordinates;
          const selected = selectedStopIds.has(station.properties.stopId);
          return (
            <Marker
              key={station.properties.stopId}
              coordinate={{ latitude: lat, longitude: lon }}
              title={station.properties.name}
              pinColor={selected ? '#1E90FF' : '#555555'}
              onPress={() => onToggleStation(station.properties)}
            />
          );
        })}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
});

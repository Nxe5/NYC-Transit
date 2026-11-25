import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Geojson, Marker, type Region } from 'react-native-maps';
import type { FeatureCollection, LineString, Point } from 'geojson';

import linesGeoJson from '@/assets/gtfs-static/subway-lines.json';
import stationsGeoJson from '@/assets/gtfs-static/subway-stations.json';
import StationMarker from '@/components/StationMarker';
import Compass from '@/components/Compass';

const NYC_REGION: Region = {
  latitude: 40.7128,
  longitude: -74.006,
  latitudeDelta: 0.35,
  longitudeDelta: 0.35,
};

type Route = { color: string; name: string };
type StationProperties = { stopId: string; name: string; routes: Route[] };
type StationFeature = { type: 'Feature'; geometry: Point; properties: StationProperties };

const stations = (stationsGeoJson as FeatureCollection<Point, StationProperties>).features as StationFeature[];
const lines = linesGeoJson as FeatureCollection<LineString>;

type Props = {
  selectedStopIds: Set<string>;
  onToggleStation: (station: StationProperties) => void;
};

export default function SubwayMap({ selectedStopIds, onToggleStation }: Props) {
  const stationMarkers = useMemo(() => stations, []);

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={NYC_REGION}
        showsUserLocation
        showsMyLocationButton
        showsCompass={false}
        userInterfaceStyle="dark"
      >
        <Geojson geojson={lines} strokeWidth={3} />
        {stationMarkers.map((station) => {
          const [lon, lat] = station.geometry.coordinates;
          const selected = selectedStopIds.has(station.properties.stopId);
          return (
            <Marker
              key={`${station.properties.stopId}-${selected}`}
              coordinate={{ latitude: lat, longitude: lon }}
              title={station.properties.name}
              anchor={{ x: 0.5, y: 0.5 }}
              tracksViewChanges={false}
              onPress={() => onToggleStation(station.properties)}
            >
              <StationMarker routes={station.properties.routes} selected={selected} />
            </Marker>
          );
        })}
      </MapView>
      <Compass />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
});

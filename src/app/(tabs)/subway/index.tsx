import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import SubwayMap, { type StationProperties } from '@/components/SubwayMap';
import StationDetailSheet from '@/components/StationDetailSheet';
import { useUserLocation } from '@/hooks/useUserLocation';
import { useTheme } from '@/constants/theme';

export default function SubwayScreen() {
  const theme = useTheme();
  const location = useUserLocation();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeStation, setActiveStation] = useState<StationProperties | null>(null);
  const [expanded, setExpanded] = useState(false);

  const toggleStation = (station: StationProperties) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(station.stopId)) {
        next.delete(station.stopId);
        if (activeStation?.stopId === station.stopId) {
          setActiveStation(null);
          setExpanded(false);
        }
      } else {
        next.add(station.stopId);
        setActiveStation(station);
        setExpanded(false);
      }
      return next;
    });
  };

  return (
    <View style={styles.container}>
      <SubwayMap selectedStopIds={selectedIds} onToggleStation={toggleStation} />

      {location.status === 'denied' && (
        <View style={[styles.banner, { backgroundColor: theme.mode === 'dark' ? 'rgba(28,28,30,0.9)' : 'rgba(255,255,255,0.9)' }]}>
          <Text style={[styles.bannerText, { color: theme.text }]}>
            Location access denied — enable it in Settings to see your position on the map.
          </Text>
        </View>
      )}

      {activeStation && (
        <StationDetailSheet
          station={activeStation}
          expanded={expanded}
          onToggleExpand={() => setExpanded((e) => !e)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  banner: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    borderRadius: 8,
    padding: 10,
  },
  bannerText: { fontSize: 13, textAlign: 'center' },
});

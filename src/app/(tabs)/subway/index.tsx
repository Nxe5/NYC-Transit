import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import SubwayMap from '@/components/SubwayMap';
import { useUserLocation } from '@/hooks/useUserLocation';

type Station = { stopId: string; name: string };

export default function SubwayScreen() {
  const location = useUserLocation();
  const [selected, setSelected] = useState<Map<string, Station>>(new Map());

  const toggleStation = (station: Station) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(station.stopId)) next.delete(station.stopId);
      else next.set(station.stopId, station);
      return next;
    });
  };

  return (
    <View style={styles.container}>
      <SubwayMap selectedStopIds={new Set(selected.keys())} onToggleStation={toggleStation} />

      {location.status === 'denied' && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            Location access denied — enable it in Settings to see your position on the map.
          </Text>
        </View>
      )}

      {selected.size > 0 && (
        <View style={styles.selectionPanel}>
          <Text style={styles.selectionTitle}>Selected stops ({selected.size})</Text>
          <ScrollView style={styles.selectionList}>
            {Array.from(selected.values()).map((s) => (
              <Text key={s.stopId} style={styles.selectionItem}>
                {s.name}
              </Text>
            ))}
          </ScrollView>
        </View>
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
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 8,
    padding: 10,
  },
  bannerText: { color: 'white', fontSize: 13, textAlign: 'center' },
  selectionPanel: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    maxHeight: 160,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  selectionTitle: { fontWeight: '600', marginBottom: 6 },
  selectionList: { maxHeight: 110 },
  selectionItem: { paddingVertical: 4, fontSize: 14 },
});

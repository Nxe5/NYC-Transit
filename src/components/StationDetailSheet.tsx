import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/constants/theme';
import type { StationProperties } from '@/components/SubwayMap';
import { useStationArrivals } from '@/hooks/useStationArrivals';
import RouteBullet from '@/components/RouteBullet';
import type { Arrival } from '@/api/subwayRealtime';

const COLLAPSED_HEIGHT = 92;
const EXPANDED_HEIGHT = 420;
const COMPASS_ORDER = ['N', 'E', 'S', 'W'] as const;

type Filter = { type: 'direction'; value: string } | { type: 'route'; value: string } | null;

type Props = {
  station: StationProperties;
  expanded: boolean;
  onToggleExpand: () => void;
};

function minutesLabel(arrivalEpochSeconds: number): string {
  const diffMs = arrivalEpochSeconds * 1000 - Date.now();
  const minutes = Math.round(diffMs / 60000);
  if (minutes <= 0) return 'Now';
  return `${minutes} min`;
}

export default function StationDetailSheet({ station, expanded, onToggleExpand }: Props) {
  const theme = useTheme();
  const height = useRef(new Animated.Value(COLLAPSED_HEIGHT)).current;
  const [filter, setFilter] = useState<Filter>(null);
  const { arrivals, loading, error } = useStationArrivals(station);

  useEffect(() => {
    setFilter(null);
  }, [station.stopId]);

  useEffect(() => {
    Animated.spring(height, { toValue: expanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT, useNativeDriver: false, friction: 10 }).start();
  }, [expanded, height]);

  const compassByChildStopId = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of station.platforms) map.set(`${p.stopId}${p.suffix}`, p.compass);
    return map;
  }, [station]);

  const availableDirections = useMemo(
    () => COMPASS_ORDER.filter((d) => station.platforms.some((p) => p.compass === d)),
    [station]
  );

  function arrivalDirection(a: Arrival) {
    return compassByChildStopId.get(a.stopId) ?? null;
  }

  const filteredArrivals = useMemo(() => {
    if (!filter) return arrivals;
    return arrivals.filter((a) =>
      filter.type === 'direction' ? arrivalDirection(a) === filter.value : a.routeId === filter.value
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivals, filter, compassByChildStopId]);

  const nextArrival = filteredArrivals[0];

  return (
    <Animated.View style={[styles.container, { height, backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Pressable style={styles.header} onPress={onToggleExpand} hitSlop={8}>
        <View style={styles.headerLeft}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {station.name}
          </Text>
          <View style={styles.bulletRow}>
            {station.routes.map((r) => (
              <RouteBullet key={r.id} color={r.color} label={r.name} size={20} />
            ))}
          </View>
          <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
            {loading && arrivals.length === 0
              ? 'Loading arrivals…'
              : error
                ? 'Arrivals unavailable'
                : nextArrival
                  ? `Next train: ${minutesLabel(nextArrival.arrivalEpochSeconds)}`
                  : 'No upcoming trains found'}
          </Text>
        </View>
        <Ionicons name={expanded ? 'chevron-down' : 'chevron-up'} size={20} color={theme.textMuted} />
      </Pressable>

      {expanded && (
        <View style={styles.body}>
          <View style={styles.filterRow}>
            {availableDirections.map((d) => (
              <Pressable
                key={d}
                onPress={() => setFilter((f) => (f?.type === 'direction' && f.value === d ? null : { type: 'direction', value: d }))}
                style={[
                  styles.directionChip,
                  {
                    backgroundColor: filter?.type === 'direction' && filter.value === d ? theme.tint : theme.background,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text style={{ color: filter?.type === 'direction' && filter.value === d ? '#FFFFFF' : theme.text, fontWeight: '700' }}>
                  {d}
                </Text>
              </Pressable>
            ))}
            <View style={styles.bulletRow}>
              {station.routes.map((r) => (
                <RouteBullet
                  key={r.id}
                  color={r.color}
                  label={r.name}
                  size={24}
                  selected={filter?.type === 'route' && filter.value === r.id}
                  dimmed={filter?.type === 'route' && filter.value !== r.id}
                  onPress={() => setFilter((f) => (f?.type === 'route' && f.value === r.id ? null : { type: 'route', value: r.id }))}
                />
              ))}
            </View>
          </View>

          <ScrollView style={styles.list}>
            {filteredArrivals.length === 0 && (
              <Text style={{ color: theme.textMuted, paddingVertical: 8 }}>No upcoming trains match this filter.</Text>
            )}
            {filteredArrivals.map((a, i) => {
              const route = station.routes.find((r) => r.id === a.routeId);
              const dir = arrivalDirection(a);
              return (
                <View key={`${a.tripId}-${a.stopId}-${i}`} style={styles.row}>
                  <RouteBullet color={route?.color ?? '#888'} label={route?.name ?? a.routeId} size={24} />
                  <Text style={[styles.rowDirection, { color: theme.textMuted }]}>{dir ?? ''}</Text>
                  <Text style={[styles.rowTime, { color: theme.text }]}>{minutesLabel(a.arrivalEpochSeconds)}</Text>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  header: {
    height: COLLAPSED_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerLeft: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: '600' },
  bulletRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  body: { flex: 1, paddingHorizontal: 16, paddingBottom: 16 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 },
  directionChip: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  rowDirection: { width: 20, fontWeight: '600' },
  rowTime: { marginLeft: 'auto', fontWeight: '600' },
});

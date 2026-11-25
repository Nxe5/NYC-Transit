import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/constants/theme';
import type { StationProperties } from '@/components/SubwayMap';
import { useStationArrivals } from '@/hooks/useStationArrivals';
import RouteBullet from '@/components/RouteBullet';
import type { Arrival } from '@/api/subwayRealtime';
import { useSelectionsStore } from '@/store/selectionsStore';

export const SHEET_COLLAPSED_HEIGHT = 112;
export const SHEET_EXPANDED_HEIGHT = 420;
const COLLAPSED_HEIGHT = SHEET_COLLAPSED_HEIGHT;
const EXPANDED_HEIGHT = SHEET_EXPANDED_HEIGHT;
const COMPASS_ORDER = ['N', 'E', 'S', 'W'] as const;
type Compass = (typeof COMPASS_ORDER)[number];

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
  const [directionFilter, setDirectionFilter] = useState<Compass | null>(null);
  const [routeFilter, setRouteFilter] = useState<string | null>(null);
  const { arrivals, loading, error } = useStationArrivals(station);

  const isSelected = useSelectionsStore((s) => s.selections.some((sel) => sel.stopId === station.stopId));
  const addSelection = useSelectionsStore((s) => s.addSelection);
  const removeSelection = useSelectionsStore((s) => s.removeSelection);

  function handleStarPress() {
    if (isSelected) {
      Alert.alert('Remove from Selections?', `${station.name} will be removed from your selections and any alerts you've set up for it.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeSelection(station.stopId) },
      ]);
    } else {
      addSelection(station.stopId, station.name);
    }
  }

  useEffect(() => {
    setDirectionFilter(null);
    setRouteFilter(null);
  }, [station.stopId]);

  useEffect(() => {
    Animated.spring(height, { toValue: expanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT, useNativeDriver: false, friction: 10 }).start();
  }, [expanded, height]);

  const compassByChildStopId = useMemo(() => {
    const map = new Map<string, Compass>();
    for (const p of station.platforms) map.set(`${p.stopId}${p.suffix}`, p.compass);
    return map;
  }, [station]);

  const availableDirections = useMemo(
    () => COMPASS_ORDER.filter((d) => station.platforms.some((p) => p.compass === d)),
    [station]
  );

  function arrivalDirection(a: Arrival): Compass | null {
    return compassByChildStopId.get(a.stopId) ?? null;
  }

  // Direction and route filters combine (AND), not mutually exclusive.
  const filteredArrivals = useMemo(
    () =>
      arrivals.filter(
        (a) => (!routeFilter || a.routeId === routeFilter) && (!directionFilter || arrivalDirection(a) === directionFilter)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [arrivals, routeFilter, directionFilter, compassByChildStopId]
  );

  function toggleRouteFilter(routeId: string) {
    setRouteFilter((f) => (f === routeId ? null : routeId));
  }
  function toggleDirectionFilter(d: Compass) {
    setDirectionFilter((f) => (f === d ? null : d));
  }

  // Collapsed summary: with a route selected, show that route's soonest arrival in
  // each direction (still obeying an active direction filter); otherwise just the
  // single overall soonest arrival.
  const summaryRows = useMemo(() => {
    if (routeFilter) {
      const dirs = directionFilter ? [directionFilter] : availableDirections;
      return dirs
        .map((d) => filteredArrivals.find((a) => arrivalDirection(a) === d))
        .filter((a): a is Arrival => !!a)
        .map((a) => ({ arrival: a, direction: arrivalDirection(a) }));
    }
    const next = filteredArrivals[0];
    return next ? [{ arrival: next, direction: arrivalDirection(next) }] : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredArrivals, routeFilter, directionFilter, availableDirections]);

  return (
    <Animated.View style={[styles.container, { height, backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Pressable style={styles.header} onPress={onToggleExpand} hitSlop={8}>
        <View style={styles.headerLeft}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {station.name}
          </Text>
          <View style={styles.bulletRow}>
            {station.routes.map((r) => (
              <RouteBullet
                key={r.id}
                color={r.color}
                label={r.name}
                size={20}
                selected={routeFilter === r.id}
                dimmed={routeFilter !== null && routeFilter !== r.id}
                onPress={() => toggleRouteFilter(r.id)}
              />
            ))}
          </View>
          {loading && arrivals.length === 0 ? (
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>Loading arrivals…</Text>
          ) : error ? (
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>Arrivals unavailable</Text>
          ) : summaryRows.length === 0 ? (
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>No upcoming trains found</Text>
          ) : (
            summaryRows.map(({ arrival, direction }, i) => {
              const route = station.routes.find((r) => r.id === arrival.routeId);
              return (
                <View key={i} style={styles.summaryRow}>
                  <RouteBullet color={route?.color ?? '#888'} label={route?.name ?? arrival.routeId} size={18} />
                  <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                    {direction ? `${direction} · ` : ''}
                    {minutesLabel(arrival.arrivalEpochSeconds)}
                  </Text>
                </View>
              );
            })
          )}
        </View>
        <View style={styles.headerRight}>
          {expanded && (
            <Pressable onPress={handleStarPress} hitSlop={8}>
              <Ionicons name={isSelected ? 'star' : 'star-outline'} size={22} color={isSelected ? theme.tint : theme.textMuted} />
            </Pressable>
          )}
          <Ionicons name={expanded ? 'chevron-down' : 'chevron-up'} size={20} color={theme.textMuted} />
        </View>
      </Pressable>

      {expanded && (
        <View style={styles.body}>
          <View style={styles.filterRow}>
            {availableDirections.map((d) => (
              <Pressable
                key={d}
                onPress={() => toggleDirectionFilter(d)}
                style={[
                  styles.directionChip,
                  { backgroundColor: directionFilter === d ? theme.tint : theme.background, borderColor: theme.border },
                ]}
              >
                <Text style={{ color: directionFilter === d ? '#FFFFFF' : theme.text, fontWeight: '700' }}>{d}</Text>
              </Pressable>
            ))}
            <View style={styles.bulletRow}>
              {station.routes.map((r) => (
                <RouteBullet
                  key={r.id}
                  color={r.color}
                  label={r.name}
                  size={24}
                  selected={routeFilter === r.id}
                  dimmed={routeFilter !== null && routeFilter !== r.id}
                  onPress={() => toggleRouteFilter(r.id)}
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
    minHeight: COLLAPSED_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerLeft: { flex: 1, gap: 4 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { fontSize: 16, fontWeight: '600' },
  bulletRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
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

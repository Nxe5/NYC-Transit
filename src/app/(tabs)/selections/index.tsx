import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { useTheme } from '@/constants/theme';
import { useSelectionsStore } from '@/store/selectionsStore';
import { subwayStationById } from '@/data/subwayStations';
import RouteBullet from '@/components/RouteBullet';

const COMPASS_ORDER = ['N', 'E', 'S', 'W'] as const;
type DirectionFilter = (typeof COMPASS_ORDER)[number] | null;

export default function SelectionsScreen() {
  const theme = useTheme();
  const selections = useSelectionsStore((s) => s.selections);
  const [query, setQuery] = useState('');
  const [routeFilter, setRouteFilter] = useState<string | null>(null);
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>(null);

  const enriched = useMemo(
    () =>
      selections
        .map((sel) => ({ sel, station: subwayStationById.get(sel.stopId) }))
        .filter((x): x is { sel: typeof selections[number]; station: NonNullable<typeof x.station> } => !!x.station),
    [selections]
  );

  const availableRoutes = useMemo(() => {
    const map = new Map<string, { id: string; color: string; name: string }>();
    for (const { station } of enriched) for (const r of station.properties.routes) map.set(r.id, r);
    return Array.from(map.values());
  }, [enriched]);

  const availableDirections = useMemo(
    () => COMPASS_ORDER.filter((d) => enriched.some(({ station }) => station.properties.platforms.some((p) => p.compass === d))),
    [enriched]
  );

  const filtered = enriched.filter(({ sel, station }) => {
    if (query.trim() && !station.properties.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (routeFilter && !station.properties.routes.some((r) => r.id === routeFilter)) return false;
    if (directionFilter && !station.properties.platforms.some((p) => p.compass === directionFilter)) return false;
    return true;
  });

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.searchBar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Ionicons name="search" size={16} color={theme.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search your selections"
          placeholderTextColor={theme.textMuted}
          style={[styles.searchInput, { color: theme.text }]}
        />
      </View>

      {(availableDirections.length > 0 || availableRoutes.length > 0) && (
        <View style={styles.filterRow}>
          {availableDirections.map((d) => (
            <Pressable
              key={d}
              onPress={() => setDirectionFilter((f) => (f === d ? null : d))}
              style={[
                styles.directionChip,
                { backgroundColor: directionFilter === d ? theme.tint : theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={{ color: directionFilter === d ? '#FFFFFF' : theme.text, fontWeight: '700' }}>{d}</Text>
            </Pressable>
          ))}
          {availableRoutes.map((r) => (
            <RouteBullet
              key={r.id}
              color={r.color}
              label={r.name}
              size={28}
              selected={routeFilter === r.id}
              dimmed={routeFilter !== null && routeFilter !== r.id}
              onPress={() => setRouteFilter((f) => (f === r.id ? null : r.id))}
            />
          ))}
        </View>
      )}

      <FlatList
        data={filtered}
        keyExtractor={({ sel }) => sel.stopId}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={{ color: theme.textMuted, textAlign: 'center', marginTop: 40 }}>
            {selections.length === 0
              ? 'No selections yet - tap a station on the Subway tab and star it to add one.'
              : 'No selections match your search/filters.'}
          </Text>
        }
        renderItem={({ item: { sel, station } }) => (
          <Pressable
            style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}
            onPress={() => router.push(`/selections/${sel.stopId}`)}
          >
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                {station.properties.name}
              </Text>
              <View style={styles.bulletRow}>
                {station.properties.routes.map((r) => (
                  <RouteBullet key={r.id} color={r.color} label={r.name} size={20} />
                ))}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 12, gap: 12 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 15 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  directionChip: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: 8, paddingBottom: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  bulletRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
});

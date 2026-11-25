import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';

import { useTheme } from '@/constants/theme';
import { useSelectionsStore } from '@/store/selectionsStore';
import { subwayStationById } from '@/data/subwayStations';
import RouteBullet from '@/components/RouteBullet';

const COMPASS_ORDER = ['N', 'E', 'S', 'W'] as const;
const PROXIMITY_PRESETS = [150, 300, 500, 1000];
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS = [1, 2, 3, 4, 5];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      {children}
    </View>
  );
}

export default function SelectionConfigScreen() {
  const { selectionId } = useLocalSearchParams<{ selectionId: string }>();
  const theme = useTheme();
  const config = useSelectionsStore((s) => s.configs[selectionId]);
  const updateConfig = useSelectionsStore((s) => s.updateConfig);
  const station = subwayStationById.get(selectionId);

  const [startText, setStartText] = useState(config?.scheduleStart ?? '07:00');
  const [endText, setEndText] = useState(config?.scheduleEnd ?? '09:00');

  const availableDirections = useMemo(
    () => (station ? COMPASS_ORDER.filter((d) => station.properties.platforms.some((p) => p.compass === d)) : []),
    [station]
  );

  if (!station || !config) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <Text style={{ color: theme.textMuted }}>Selection not found.</Text>
      </View>
    );
  }

  const { properties } = station;

  function commitTime(field: 'scheduleStart' | 'scheduleEnd', text: string) {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) updateConfig(selectionId, { [field]: text });
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={{ gap: 16, padding: 16 }}>
      <Stack.Screen options={{ title: properties.name }} />
      <View style={styles.headerRow}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>{properties.name}</Text>
        <View style={styles.bulletRow}>
          {properties.routes.map((r) => (
            <RouteBullet key={r.id} color={r.color} label={r.name} size={24} />
          ))}
        </View>
      </View>

      <Section title="Proximity alert">
        <View style={styles.rowBetween}>
          <Text style={{ color: theme.text }}>Notify when I'm near this stop</Text>
          <Switch
            value={config.proximityEnabled}
            onValueChange={(v) => updateConfig(selectionId, { proximityEnabled: v })}
          />
        </View>
        {config.proximityEnabled && (
          <View style={styles.chipRow}>
            {PROXIMITY_PRESETS.map((m) => (
              <Pressable
                key={m}
                onPress={() => updateConfig(selectionId, { proximityThresholdMeters: m })}
                style={[
                  styles.chip,
                  {
                    backgroundColor: config.proximityThresholdMeters === m ? theme.tint : theme.background,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text style={{ color: config.proximityThresholdMeters === m ? '#FFFFFF' : theme.text }}>{m}m</Text>
              </Pressable>
            ))}
          </View>
        )}
      </Section>

      <Section title="Track a specific train">
        <Text style={{ color: theme.textMuted, fontSize: 13 }}>Optionally narrow to one line and/or direction, and see the next few arrivals.</Text>
        <View style={styles.chipRow}>
          <Pressable
            onPress={() => updateConfig(selectionId, { trackRouteId: null })}
            style={[styles.chip, { backgroundColor: !config.trackRouteId ? theme.tint : theme.background, borderColor: theme.border }]}
          >
            <Text style={{ color: !config.trackRouteId ? '#FFFFFF' : theme.text }}>Any</Text>
          </Pressable>
          {properties.routes.map((r) => (
            <RouteBullet
              key={r.id}
              color={r.color}
              label={r.name}
              size={28}
              selected={config.trackRouteId === r.id}
              dimmed={config.trackRouteId !== null && config.trackRouteId !== r.id}
              onPress={() => updateConfig(selectionId, { trackRouteId: config.trackRouteId === r.id ? null : r.id })}
            />
          ))}
        </View>
        <View style={styles.chipRow}>
          <Pressable
            onPress={() => updateConfig(selectionId, { trackDirection: null })}
            style={[styles.chip, { backgroundColor: !config.trackDirection ? theme.tint : theme.background, borderColor: theme.border }]}
          >
            <Text style={{ color: !config.trackDirection ? '#FFFFFF' : theme.text }}>Any</Text>
          </Pressable>
          {availableDirections.map((d) => (
            <Pressable
              key={d}
              onPress={() => updateConfig(selectionId, { trackDirection: config.trackDirection === d ? null : d })}
              style={[
                styles.chip,
                { backgroundColor: config.trackDirection === d ? theme.tint : theme.background, borderColor: theme.border },
              ]}
            >
              <Text style={{ color: config.trackDirection === d ? '#FFFFFF' : theme.text, fontWeight: '700' }}>{d}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.rowBetween}>
          <Text style={{ color: theme.text }}>Show next</Text>
          <View style={styles.chipRow}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => updateConfig(selectionId, { nextCount: n })}
                style={[
                  styles.chip,
                  { backgroundColor: config.nextCount === n ? theme.tint : theme.background, borderColor: theme.border },
                ]}
              >
                <Text style={{ color: config.nextCount === n ? '#FFFFFF' : theme.text }}>{n}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Section>

      <Section title="Scheduled arrival notification">
        <Text style={{ color: theme.textMuted, fontSize: 13 }}>
          E.g. "D train at this stop is 5 min away" - only checked during the time window below, on the days you pick.
        </Text>
        <View style={styles.rowBetween}>
          <Text style={{ color: theme.text }}>Enabled</Text>
          <Switch value={config.scheduleEnabled} onValueChange={(v) => updateConfig(selectionId, { scheduleEnabled: v })} />
        </View>
        {config.scheduleEnabled && (
          <>
            <View style={styles.rowBetween}>
              <Text style={{ color: theme.text }}>From</Text>
              <TextInput
                value={startText}
                onChangeText={setStartText}
                onEndEditing={() => commitTime('scheduleStart', startText)}
                placeholder="07:00"
                placeholderTextColor={theme.textMuted}
                style={[styles.timeInput, { color: theme.text, borderColor: theme.border }]}
              />
              <Text style={{ color: theme.text }}>to</Text>
              <TextInput
                value={endText}
                onChangeText={setEndText}
                onEndEditing={() => commitTime('scheduleEnd', endText)}
                placeholder="09:00"
                placeholderTextColor={theme.textMuted}
                style={[styles.timeInput, { color: theme.text, borderColor: theme.border }]}
              />
            </View>
            <View style={styles.chipRow}>
              {DAY_LABELS.map((label, i) => {
                const active = config.scheduleDays.includes(i);
                return (
                  <Pressable
                    key={i}
                    onPress={() =>
                      updateConfig(selectionId, {
                        scheduleDays: active ? config.scheduleDays.filter((d) => d !== i) : [...config.scheduleDays, i].sort(),
                      })
                    }
                    style={[styles.chip, { backgroundColor: active ? theme.tint : theme.background, borderColor: theme.border }]}
                  >
                    <Text style={{ color: active ? '#FFFFFF' : theme.text, fontSize: 12 }}>{label}</Text>
                  </Pressable>
                );
              })}
              <Pressable onPress={() => updateConfig(selectionId, { scheduleDays: WEEKDAYS })} style={styles.chip}>
                <Text style={{ color: theme.tint, fontSize: 12 }}>Weekdays</Text>
              </Pressable>
            </View>
            <View style={styles.rowBetween}>
              <Text style={{ color: theme.text }}>Alert when within</Text>
              <View style={styles.chipRow}>
                {[3, 5, 10, 15].map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => updateConfig(selectionId, { scheduleThresholdMinutes: m })}
                    style={[
                      styles.chip,
                      { backgroundColor: config.scheduleThresholdMinutes === m ? theme.tint : theme.background, borderColor: theme.border },
                    ]}
                  >
                    <Text style={{ color: config.scheduleThresholdMinutes === m ? '#FFFFFF' : theme.text }}>{m}m</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )}
      </Section>

      <Text style={{ color: theme.textMuted, fontSize: 12, textAlign: 'center' }}>
        Alerts only fire while NYC-Transit is open (foreground) - this is a current Expo Go limitation, not a bug.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { gap: 8 },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  bulletRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  section: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    width: 72,
    textAlign: 'center',
  },
});

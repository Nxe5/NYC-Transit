import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/constants/theme';
import type { StationProperties } from '@/components/SubwayMap';

const COLLAPSED_HEIGHT = 92;
const EXPANDED_HEIGHT = 320;

type Props = {
  station: StationProperties;
  expanded: boolean;
  onToggleExpand: () => void;
};

export default function StationDetailSheet({ station, expanded, onToggleExpand }: Props) {
  const theme = useTheme();
  const height = useRef(new Animated.Value(COLLAPSED_HEIGHT)).current;

  useEffect(() => {
    Animated.spring(height, {
      toValue: expanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT,
      useNativeDriver: false,
      friction: 10,
    }).start();
  }, [expanded, height]);

  return (
    <Animated.View
      style={[styles.container, { height, backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Pressable style={styles.header} onPress={onToggleExpand} hitSlop={8}>
        <View style={styles.titleRow}>
          <View style={styles.dots}>
            {station.routes.map((r, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: r.color }]} />
            ))}
          </View>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {station.name}
          </Text>
        </View>
        <Ionicons name={expanded ? 'chevron-down' : 'chevron-up'} size={20} color={theme.textMuted} />
      </Pressable>

      {expanded && (
        <View style={styles.body}>
          <Text style={{ color: theme.textMuted }}>More station info (live arrivals, etc.) coming soon.</Text>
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
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  title: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  body: { paddingHorizontal: 16, paddingBottom: 16 },
});

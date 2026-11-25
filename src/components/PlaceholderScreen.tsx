import { View, Text, StyleSheet } from 'react-native';

import { useTheme } from '@/constants/theme';

export default function PlaceholderScreen({ title, note }: { title: string; note: string }) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.note, { color: theme.textMuted }]}>{note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  title: { fontSize: 20, fontWeight: '600' },
  note: { textAlign: 'center' },
});

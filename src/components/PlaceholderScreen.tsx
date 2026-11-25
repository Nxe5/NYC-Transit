import { View, Text, StyleSheet } from 'react-native';

import { theme } from '@/constants/theme';

export default function PlaceholderScreen({ title, note }: { title: string; note: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 24,
    backgroundColor: theme.background,
  },
  title: { fontSize: 20, fontWeight: '600', color: theme.text },
  note: { color: theme.textMuted, textAlign: 'center' },
});

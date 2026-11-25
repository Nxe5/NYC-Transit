import { View, Text, StyleSheet } from 'react-native';

export default function SelectionsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>My Selections</Text>
      <Text>Saved stops + per-stop monitoring config land here in Phase 4.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 20, fontWeight: '600' },
});

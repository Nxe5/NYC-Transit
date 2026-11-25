import { View, Text, StyleSheet } from 'react-native';

export default function SubwayScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Subway</Text>
      <Text>Map + line overlays land here in Phase 1.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 20, fontWeight: '600' },
});

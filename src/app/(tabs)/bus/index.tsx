import { View, Text, StyleSheet } from 'react-native';

export default function BusScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Bus</Text>
      <Text>Live SIRI arrivals land here in Phase 3.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 20, fontWeight: '600' },
});

import { View, Text, StyleSheet } from 'react-native';

export default function OmnySetupScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>OMNY Ride Tracking Setup</Text>
      <Text>Shortcuts automation instructions + webhook URL land here in Phase 5.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  title: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
});

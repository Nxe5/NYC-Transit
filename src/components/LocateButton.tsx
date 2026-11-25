import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/constants/theme';

type Props = { bottomOffset: number; onPress: () => void };

export default function LocateButton({ bottomOffset, onPress }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.container,
        { bottom: bottomOffset, backgroundColor: theme.mode === 'dark' ? 'rgba(28,28,30,0.9)' : 'rgba(255,255,255,0.92)' },
      ]}
    >
      <Ionicons name="locate" size={20} color={theme.tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
});

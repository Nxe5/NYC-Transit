import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useThemeStore } from '@/store/themeStore';
import { useTheme } from '@/constants/theme';

export default function ThemeToggleButton() {
  const mode = useThemeStore((s) => s.mode);
  const toggle = useThemeStore((s) => s.toggle);
  const theme = useTheme();

  return (
    <Pressable onPress={toggle} hitSlop={12} style={{ marginLeft: 12 }}>
      <Ionicons name={mode === 'dark' ? 'moon' : 'sunny'} size={20} color={theme.text} />
    </Pressable>
  );
}

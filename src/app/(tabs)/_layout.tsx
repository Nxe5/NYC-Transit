import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/constants/theme';
import ThemeToggleButton from '@/components/ThemeToggleButton';

function tabIcon(name: keyof typeof Ionicons.glyphMap) {
  return ({ color, size }: { color: unknown; size: number }) => (
    <Ionicons name={name} size={size} color={typeof color === 'string' ? color : '#000'} />
  );
}

export default function TabsLayout() {
  const theme = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerLeft: () => <ThemeToggleButton />,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border },
        tabBarActiveTintColor: theme.tint,
        tabBarInactiveTintColor: theme.textMuted,
      }}
    >
      <Tabs.Screen name="subway" options={{ title: 'Subway', tabBarIcon: tabIcon('subway') }} />
      <Tabs.Screen name="bus" options={{ title: 'Bus', tabBarIcon: tabIcon('bus') }} />
      <Tabs.Screen name="rail" options={{ title: 'Rail', tabBarIcon: tabIcon('train') }} />
      <Tabs.Screen name="selections" options={{ title: 'My Selections', tabBarIcon: tabIcon('star') }} />
      <Tabs.Screen name="alerts" options={{ title: 'Alerts', tabBarIcon: tabIcon('notifications') }} />
    </Tabs>
  );
}

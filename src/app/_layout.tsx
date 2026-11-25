import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useTheme } from '@/constants/theme';
import { useSelectionsStore } from '@/store/selectionsStore';
import { useSelectionsMonitor } from '@/hooks/useSelectionsMonitor';

export default function RootLayout() {
  const theme = useTheme();
  const load = useSelectionsStore((s) => s.load);

  useEffect(() => {
    load();
  }, [load]);

  useSelectionsMonitor();

  return (
    <>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.surface },
          headerTintColor: theme.text,
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding/omny-setup" options={{ title: 'Set Up OMNY Tracking' }} />
      </Stack>
    </>
  );
}

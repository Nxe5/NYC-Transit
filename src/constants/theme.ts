import { useThemeStore } from '@/store/themeStore';

export const themes = {
  dark: {
    mode: 'dark' as const,
    background: '#000000',
    surface: '#1C1C1E',
    border: '#2C2C2E',
    text: '#FFFFFF',
    textMuted: '#8E8E93',
    tint: '#0A84FF',
    mapMarkerOutline: '#1C1C1E',
  },
  light: {
    mode: 'light' as const,
    background: '#FFFFFF',
    surface: '#F2F2F7',
    border: '#D1D1D6',
    text: '#000000',
    textMuted: '#6D6D72',
    tint: '#007AFF',
    mapMarkerOutline: '#FFFFFF',
  },
};

export type Theme = (typeof themes)[keyof typeof themes];

export function useTheme(): Theme {
  const mode = useThemeStore((s) => s.mode);
  return themes[mode];
}

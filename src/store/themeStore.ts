import { create } from 'zustand';

type ThemeMode = 'light' | 'dark';
type ThemeState = { mode: ThemeMode; toggle: () => void };

export const useThemeStore = create<ThemeState>((set) => ({
  mode: 'dark',
  toggle: () => set((s) => ({ mode: s.mode === 'dark' ? 'light' : 'dark' })),
}));

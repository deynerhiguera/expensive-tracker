import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PROFILE } from '../config/app';

export type Currency = 'COP' | 'USD';

interface PreferencesStore {
  displayName: string;
  iconName: string;
  accentKey: string;
  darkMode: boolean;
  currency: Currency;
  copPerUsd: number | null; // null → DEFAULT_COP_PER_USD
  setDisplayName: (name: string) => void;
  setIconName: (name: string) => void;
  setAccentKey: (key: string) => void;
  setDarkMode: (v: boolean) => void;
  toggleDarkMode: () => void;
  setCurrency: (currency: Currency) => void;
  setCopPerUsd: (rate: number) => void;
  reset: () => void;
}

const DEFAULTS = {
  displayName: PROFILE.displayName,
  iconName: 'User',
  accentKey: 'violet',
  darkMode: false,
};

export const usePreferencesStore = create<PreferencesStore>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      // Kept out of DEFAULTS so resetting the appearance leaves them alone.
      currency: 'COP',
      copPerUsd: null,
      setCurrency: (currency) => set({ currency }),
      setCopPerUsd: (rate) => set({ copPerUsd: rate }),
      setDisplayName: (name) => set({ displayName: name }),
      setIconName: (name) => set({ iconName: name }),
      setAccentKey: (key) => set({ accentKey: key }),
      setDarkMode: (v) => set({ darkMode: v }),
      toggleDarkMode: () => set((s) => ({ darkMode: !s.darkMode })),
      reset: () => set(DEFAULTS),
    }),
    { name: 'expensive-tracker:preferences' },
  ),
);

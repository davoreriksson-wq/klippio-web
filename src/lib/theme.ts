export type ThemePreference = 'system' | 'light' | 'dark';

export type M3SeedId = 'pixel-blue' | 'crimson' | 'sage' | 'ochre' | 'indigo';

export type DensityMode = 'comfortable' | 'compact';

export interface M3SeedOption {
  id: M3SeedId;
  label: string;
  swatchLight: string;
  swatchDark: string;
}

export const M3_SEEDS: M3SeedOption[] = [
  { id: 'pixel-blue', label: 'Pixel Blue', swatchLight: '#1B5EBA', swatchDark: '#A9C7FF' },
  { id: 'crimson', label: 'Slate Red', swatchLight: '#B83220', swatchDark: '#FFB4A8' },
  { id: 'sage', label: 'Android Sage', swatchLight: '#2B6B46', swatchDark: '#93D8AA' },
  { id: 'ochre', label: 'Cinema Ochre', swatchLight: '#8C5A00', swatchDark: '#F5BF65' },
  { id: 'indigo', label: 'Material Indigo', swatchLight: '#5147B8', swatchDark: '#C4BFFF' },
];

export const THEME_PREF_KEY = 'klippio_theme_pref';
export const LEGACY_THEME_KEY = 'klippio_theme';
export const M3_SEED_KEY = 'klippio_m3_seed';
export const DENSITY_KEY = 'klippio_density';

export function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function readStoredThemePref(): ThemePreference {
  try {
    const stored =
      window.localStorage.getItem(THEME_PREF_KEY) ||
      window.localStorage.getItem(LEGACY_THEME_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return 'system';
}

export function readStoredM3Seed(): M3SeedId {
  try {
    const stored = window.localStorage.getItem(M3_SEED_KEY);
    if (stored && M3_SEEDS.some((s) => s.id === stored)) {
      return stored as M3SeedId;
    }
  } catch {
    // Ignore storage errors
  }
  return 'pixel-blue';
}

export function readStoredDensity(): DensityMode {
  try {
    const stored = window.localStorage.getItem(DENSITY_KEY);
    if (stored === 'comfortable' || stored === 'compact') {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return 'comfortable';
}

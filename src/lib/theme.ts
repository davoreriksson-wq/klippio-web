export type ThemePreference = 'system' | 'light' | 'dark';

export type M3SeedId = 'klippio-violet' | 'pixel-blue' | 'crimson' | 'sage' | 'ochre';

export type DensityMode = 'comfortable' | 'compact';

export interface M3SeedOption {
  id: M3SeedId;
  label: string;
  swatchLight: string;
  swatchDark: string;
}

export interface M3SemanticTokens {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  surface: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
}

/**
 * Klippio Material You (M3) Seed Configuration
 * Primary: #5B4CE0 | Secondary: #29B6F6 | Tertiary: #E06D53 | Dark Base: #1D1936
 */
export const KLIPPIO_M3_SEEDS = {
  primary: '#5B4CE0',
  secondary: '#29B6F6',
  tertiary: '#E06D53',
  darkBase: '#1D1936',
} as const;

export const KLIPPIO_M3_TOKENS: Record<'dark' | 'light', M3SemanticTokens> = {
  dark: {
    primary: '#C7C2FF',
    onPrimary: '#290F9E',
    primaryContainer: '#412FBE',
    onPrimaryContainer: '#E5E1FF',
    secondary: '#7FD2FF',
    onSecondary: '#00344D',
    secondaryContainer: '#004C6E',
    onSecondaryContainer: '#CBEBFF',
    tertiary: '#FFB4A2',
    onTertiary: '#5F180A',
    tertiaryContainer: '#852C1A',
    onTertiaryContainer: '#FFDAD1',
    surface: '#131024',
    surfaceContainerLowest: '#0E0C1D',
    surfaceContainerLow: '#18142E',
    surfaceContainer: '#1D1936',
    surfaceContainerHigh: '#272245',
    surfaceContainerHighest: '#332D57',
    onSurface: '#E4E1F5',
    onSurfaceVariant: '#C6C0E2',
    outline: '#908AAD',
    outlineVariant: '#474360',
  },
  light: {
    primary: '#5B4CE0',
    onPrimary: '#FFFFFF',
    primaryContainer: '#E5E1FF',
    onPrimaryContainer: '#160067',
    secondary: '#006591',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#CBEBFF',
    onSecondaryContainer: '#001E2E',
    tertiary: '#B54A32',
    onTertiary: '#FFFFFF',
    tertiaryContainer: '#FFDAD1',
    onTertiaryContainer: '#3D0E04',
    surface: '#FBFBFF',
    surfaceContainerLowest: '#FFFFFF',
    surfaceContainerLow: '#F5F4FD',
    surfaceContainer: '#ECEAF9',
    surfaceContainerHigh: '#E4E1F5',
    surfaceContainerHighest: '#DCD8F0',
    onSurface: '#18142E',
    onSurfaceVariant: '#474360',
    outline: '#767093',
    outlineVariant: '#C6C0E2',
  },
};

export const M3_SEEDS: M3SeedOption[] = [
  { id: 'klippio-violet', label: 'Klippio Violet', swatchLight: '#5B4CE0', swatchDark: '#C7C2FF' },
  { id: 'pixel-blue', label: 'Pixel Blue', swatchLight: '#1B5EBA', swatchDark: '#A9C7FF' },
  { id: 'crimson', label: 'Slate Red', swatchLight: '#B83220', swatchDark: '#FFB4A8' },
  { id: 'sage', label: 'Android Sage', swatchLight: '#2B6B46', swatchDark: '#93D8AA' },
  { id: 'ochre', label: 'Cinema Ochre', swatchLight: '#8C5A00', swatchDark: '#F5BF65' },
];

export const THEME_PREF_KEY = 'klippio_theme_pref_v2';
export const M3_SEED_KEY = 'klippio_m3_seed_v2';
export const DENSITY_KEY = 'klippio_density';

export function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function readStoredThemePref(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_PREF_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  // Video/media-focused default: Dark mode
  return 'dark';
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
  return 'klippio-violet';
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

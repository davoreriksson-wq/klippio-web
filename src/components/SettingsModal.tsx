import { useEffect } from 'react';
import {
  Check,
  HardDrive,
  Monitor,
  Moon,
  Palette,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {
  M3_SEEDS,
  type DensityMode,
  type M3SeedId,
  type ThemePreference,
} from '../lib/theme';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  themePref: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  onChangeThemePref: (pref: ThemePreference) => void;
  m3Seed: M3SeedId;
  onChangeM3Seed: (seed: M3SeedId) => void;
  density: DensityMode;
  onChangeDensity: (density: DensityMode) => void;
  projectCount: number;
  logCount: number;
}

export function SettingsModal({
  open,
  onClose,
  themePref,
  resolvedTheme,
  onChangeThemePref,
  m3Seed,
  onChangeM3Seed,
  density,
  onChangeDensity,
  projectCount,
  logCount,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeSeedObj = M3_SEEDS.find((s) => s.id === m3Seed) ?? M3_SEEDS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 sm:p-6 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-m3-sheet rounded-[28px] shadow-2xl my-auto max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 shrink-0">
          <h2 id="settings-modal-title" className="font-headline text-xl text-m3-on-surface">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-high hover:text-m3-on-surface transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 pb-6 space-y-6">
          {/* 1. Appearance (Theme Mode + Material You Color Seeds + Density) */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-m3-on-surface">
              <Palette className="w-4 h-4 text-m3-primary" strokeWidth={2} />
              <span>Appearance</span>
            </div>

            <div className="p-4 rounded-2xl bg-m3-shell space-y-5">
              {/* Theme Mode */}
              <div className="space-y-2">
                <span className="block text-[11px] text-m3-on-surface-variant">Theme Mode</span>
                <div
                  className="grid grid-cols-3 p-1 gap-1 rounded-full bg-m3-surface-container"
                  role="group"
                  aria-label="Theme mode"
                >
                  {(
                    [
                      { id: 'system', label: 'Auto', icon: Monitor },
                      { id: 'light', label: 'Light', icon: Sun },
                      { id: 'dark', label: 'Dark', icon: Moon },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const isActive = themePref === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onChangeThemePref(item.id)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                            : 'bg-transparent text-m3-on-surface-variant hover:bg-m3-surface-high'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" strokeWidth={2} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Material You Dynamic Color Seeds */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-[11px] text-m3-on-surface-variant">
                    Material You Color
                  </span>
                  <span className="text-[11px] font-bold text-m3-on-surface">
                    {activeSeedObj.label}
                  </span>
                </div>
                <div
                  className="flex items-center gap-3"
                  role="group"
                  aria-label="Dynamic color theme"
                >
                  {M3_SEEDS.map((seed) => {
                    const isActive = m3Seed === seed.id;
                    const swatchColor =
                      resolvedTheme === 'dark' ? seed.swatchDark : seed.swatchLight;
                    return (
                      <button
                        key={seed.id}
                        type="button"
                        title={seed.label}
                        aria-label={`Use ${seed.label} Material color`}
                        aria-pressed={isActive}
                        onClick={() => onChangeM3Seed(seed.id)}
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                          isActive ? 'scale-105 shadow-md' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: swatchColor }}
                      >
                        {isActive && (
                          <Check
                            className={`w-4 h-4 ${
                              resolvedTheme === 'dark'
                                ? 'text-m3-surface-container-lowest'
                                : 'text-white'
                            }`}
                            strokeWidth={2.5}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Active Material You Accent Roles Preview */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-m3-surface-container">
                    <span className="w-3 h-3 rounded-full bg-m3-primary shrink-0" />
                    <span className="text-[10px] text-m3-on-surface-variant truncate">Primary</span>
                  </div>
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-m3-surface-container">
                    <span className="w-3 h-3 rounded-full bg-m3-secondary shrink-0" />
                    <span className="text-[10px] text-m3-on-surface-variant truncate">
                      Secondary
                    </span>
                  </div>
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-m3-surface-container">
                    <span className="w-3 h-3 rounded-full bg-m3-tertiary shrink-0" />
                    <span className="text-[10px] text-m3-on-surface-variant truncate">
                      Tertiary
                    </span>
                  </div>
                </div>
              </div>

              {/* Clip List Density */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] text-m3-on-surface-variant">
                  <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Clip List Density</span>
                </div>
                <div
                  className="grid grid-cols-2 p-1 gap-1 rounded-full bg-m3-surface-container"
                  role="group"
                  aria-label="Clip list density"
                >
                  {(
                    [
                      { id: 'comfortable', label: 'Comfortable' },
                      { id: 'compact', label: 'Compact' },
                    ] as const
                  ).map((item) => {
                    const isActive = density === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onChangeDensity(item.id)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center justify-center transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                            : 'bg-transparent text-m3-on-surface-variant hover:bg-m3-surface-high'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 2. Local Storage Summary */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-m3-on-surface">
              <HardDrive className="w-4 h-4 text-m3-primary" strokeWidth={2} />
              <span>Local Storage</span>
            </div>

            <div className="p-4 rounded-2xl bg-m3-surface-container space-y-2">
              <div className="flex items-center justify-between text-xs text-m3-on-surface">
                <span>Saved in this browser</span>
                <span className="font-bold tabular-nums">
                  {projectCount} {projectCount === 1 ? 'project' : 'projects'} · {logCount}{' '}
                  {logCount === 1 ? 'log' : 'logs'}
                </span>
              </div>
              <p className="text-[11px] text-m3-on-surface-variant leading-relaxed">
                All projects, crew details, MediaInfo imports, ratings, and notes are stored
                automatically on your device and remain available offline.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

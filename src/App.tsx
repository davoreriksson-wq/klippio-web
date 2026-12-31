import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ChevronRight, Cloud, CloudUpload, HelpCircle, Settings } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  DENSITY_KEY,
  M3_SEED_KEY,
  THEME_PREF_KEY,
  getSystemTheme,
  readStoredDensity,
  readStoredM3Seed,
  readStoredThemePref,
  type DensityMode,
  type M3SeedId,
  type ThemePreference,
} from './lib/theme';
import {
  clearLocalKlippioData,
  createBlankFilmLog,
  createNewProject,
  loadFilmLogs,
  loadProjects,
  saveFilmLogs,
  saveProjects,
} from './lib/storage';
import {
  createCloudLog,
  createCloudLogsBatch,
  createCloudProject,
  deleteCloudLog,
  deleteCloudProjectWithLogs,
  migrateLocalKlippioToCloud,
  subscribeToKlippioLogs,
  subscribeToKlippioProjects,
  toggleCloudLogFavorite,
  updateCloudLog,
  updateCloudProject,
} from './lib/klippioCloudService';
import type { FilmLog, KlippioProject, PdfExportConfig } from './types/klippio';
import type { ClipFilterState, ClipSortKey } from './lib/logFilterSort';
import { ProjectsHome } from './components/ProjectsHome';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { FilmLogDetailView } from './components/FilmLogDetailView';
import { PdfExportModal } from './components/PdfExportModal';
import { PrintSheet } from './components/PrintSheet';
import { SettingsModal } from './components/SettingsModal';
import { AppFooter, AppInfoModal, type InfoModalSection } from './components/AppInfoModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

interface PrintPayload {
  project: KlippioProject;
  logs: FilmLog[];
  config: PdfExportConfig;
}

const CLOUD_SAVE_DEBOUNCE_MS = 1200;
const PROJECTS_VIEW_KEY = 'klippio_projects_view_v1';
const CLIPS_VIEW_KEY = 'klippio_clips_view_v1';

export type ViewMode = 'list' | 'detailed';

function readStoredViewMode(key: string, fallback: ViewMode): ViewMode {
  try {
    const val = window.localStorage.getItem(key);
    if (val === 'list' || val === 'detailed') return val;
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

export default function App() {
  // Firebase Authentication State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  // Cloud Sync State
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingLocalCount, setPendingLocalCount] = useState(0);
  const [migratingLocal, setMigratingLocal] = useState(false);

  // Material You Theme & Appearance State (preserved)
  const [themePref, setThemePref] = useState<ThemePreference>(() => readStoredThemePref());
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(() => getSystemTheme());
  const [m3Seed, setM3Seed] = useState<M3SeedId>(() => readStoredM3Seed());
  const [density, setDensity] = useState<DensityMode>(() => readStoredDensity());
  const [projectsViewMode, setProjectsViewMode] = useState<ViewMode>(() =>
    readStoredViewMode(PROJECTS_VIEW_KEY, 'detailed'),
  );
  const [clipsViewMode, setClipsViewMode] = useState<ViewMode>(() =>
    readStoredViewMode(CLIPS_VIEW_KEY, 'list'),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [infoModalSection, setInfoModalSection] = useState<InfoModalSection | null>(null);

  const resolvedTheme: 'light' | 'dark' = themePref === 'system' ? systemTheme : themePref;

  useEffect(() => {
    setAvatarError(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.setAttribute('data-m3-seed', m3Seed);
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      const surfaceColor = getComputedStyle(root)
        .getPropertyValue('--md-sys-color-surface')
        .trim();
      if (surfaceColor) {
        themeMeta.setAttribute('content', surfaceColor);
      }
    }
    try {
      window.localStorage.setItem(THEME_PREF_KEY, themePref);
      window.localStorage.setItem(M3_SEED_KEY, m3Seed);
      window.localStorage.setItem(DENSITY_KEY, density);
      window.localStorage.setItem(PROJECTS_VIEW_KEY, projectsViewMode);
      window.localStorage.setItem(CLIPS_VIEW_KEY, clipsViewMode);
    } catch {
      // Ignore storage errors
    }
  }, [themePref, resolvedTheme, m3Seed, density, projectsViewMode, clipsViewMode]);

  // Projects & Film Logs State (localStorage when signed out, Firestore when signed in)
  const [projects, setProjects] = useState<KlippioProject[]>(() => loadProjects());
  const [logs, setLogs] = useState<FilmLog[]>(() => loadFilmLogs());

  // Navigation: Start (Projects) -> Project Workspace -> Film Log Detail
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeLogId, setActiveLogId] = useState<string | null>(null);

  // PDF Export Modal & Print Sheet State
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfLockedLogId, setPdfLockedLogId] = useState<string | null>(null);
  const [pdfInitialFilter, setPdfInitialFilter] = useState<ClipFilterState | null>(null);
  const [pdfInitialSortBy, setPdfInitialSortBy] = useState<ClipSortKey>('newest');
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);

  // Debounced cloud write queues (prevents keystroke writes and typing jitter)
  const pendingProjectSavesRef = useRef<
    Map<string, { timer: number; data: KlippioProject }>
  >(new Map());
  const pendingLogSavesRef = useRef<Map<string, { timer: number; data: FilmLog }>>(new Map());

  const flushPendingSaves = useCallback(async () => {
    const projectEntries = Array.from(pendingProjectSavesRef.current.entries());
    pendingProjectSavesRef.current.clear();
    const logEntries = Array.from(pendingLogSavesRef.current.entries());
    pendingLogSavesRef.current.clear();

    const tasks: Promise<void>[] = [];
    for (const [, entry] of projectEntries) {
      window.clearTimeout(entry.timer);
      tasks.push(
        updateCloudProject(entry.data).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Could not save project changes.');
        }),
      );
    }
    for (const [, entry] of logEntries) {
      window.clearTimeout(entry.timer);
      tasks.push(
        updateCloudLog(entry.data).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Could not save film log changes.');
        }),
      );
    }
    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        // Clear any queued cloud timers when signed out
        for (const entry of pendingProjectSavesRef.current.values()) {
          window.clearTimeout(entry.timer);
        }
        pendingProjectSavesRef.current.clear();
        for (const entry of pendingLogSavesRef.current.values()) {
          window.clearTimeout(entry.timer);
        }
        pendingLogSavesRef.current.clear();

        setProjects(loadProjects());
        setLogs(loadFilmLogs());
        setActiveProjectId(null);
        setActiveLogId(null);
        setPendingLocalCount(0);
        setLoadingCloud(false);
        setSyncError(null);
      }
    });
    return unsubscribe;
  }, []);

  // Live Firestore subscriptions when signed in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;

    setLoadingCloud(true);
    setSyncError(null);
    setActiveProjectId(null);
    setActiveLogId(null);

    const localProjs = loadProjects();
    const localLogs = loadFilmLogs();
    if (localProjs.length > 0 || localLogs.length > 0) {
      setPendingLocalCount(localProjs.length + localLogs.length);
    } else {
      setPendingLocalCount(0);
    }

    const unsubProjects = subscribeToKlippioProjects(
      uid,
      (cloudProjects) => {
        setProjects(() => {
          if (pendingProjectSavesRef.current.size === 0) return cloudProjects;
          return cloudProjects.map(
            (proj) => pendingProjectSavesRef.current.get(proj.id)?.data ?? proj,
          );
        });
        setLoadingCloud(false);
      },
      (err) => {
        setSyncError(err.message);
        setLoadingCloud(false);
      },
    );

    const unsubLogs = subscribeToKlippioLogs(
      uid,
      (cloudLogs) => {
        setLogs(() => {
          if (pendingLogSavesRef.current.size === 0) return cloudLogs;
          return cloudLogs.map((log) => pendingLogSavesRef.current.get(log.id)?.data ?? log);
        });
      },
      (err) => {
        setSyncError(err.message);
      },
    );

    return () => {
      unsubProjects();
      unsubLogs();
    };
  }, [authReady, uid]);

  // Persist locally ONLY when signed out
  useEffect(() => {
    if (!authReady || uid) return;
    saveProjects(projects);
  }, [projects, authReady, uid]);

  useEffect(() => {
    if (!authReady || uid) return;
    saveFilmLogs(logs);
  }, [logs, authReady, uid]);

  // Flush pending cloud edits on page unload
  useEffect(() => {
    const onBeforeUnload = () => {
      if (pendingProjectSavesRef.current.size > 0 || pendingLogSavesRef.current.size > 0) {
        void flushPendingSaves();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [flushPendingSaves]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup was blocked. Allow popups and try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await flushPendingSaves();
    await signOut(auth);
  };

  const handleMigrateLocalToCloud = async () => {
    if (!uid || migratingLocal) return;
    setMigratingLocal(true);
    setSyncError(null);
    try {
      const localProjs = loadProjects();
      const localLogs = loadFilmLogs();
      await migrateLocalKlippioToCloud(uid, localProjs, localLogs);
      clearLocalKlippioData();
      setPendingLocalCount(0);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Could not sync local data to cloud.');
    } finally {
      setMigratingLocal(false);
    }
  };

  const handleDismissLocalMigration = () => {
    clearLocalKlippioData();
    setPendingLocalCount(0);
  };

  const activeProject = useMemo(
    () => (activeProjectId ? projects.find((p) => p.id === activeProjectId) ?? null : null),
    [projects, activeProjectId],
  );

  const activeProjectLogs = useMemo(() => {
    if (!activeProjectId) return [];
    return logs.filter((l) => l.projectId === activeProjectId);
  }, [logs, activeProjectId]);

  const activeLog = useMemo(
    () => (activeLogId ? activeProjectLogs.find((l) => l.id === activeLogId) ?? null : null),
    [activeProjectLogs, activeLogId],
  );

  const projectPeopleSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    for (const log of activeProjectLogs) {
      for (const person of log.people) {
        const trimmed = person.trim();
        if (!trimmed) continue;
        const key = trimmed.toLowerCase();
        if (!map.has(key)) map.set(key, trimmed);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.localeCompare(b, 'sv', { sensitivity: 'base' }),
    );
  }, [activeProjectLogs]);

  // Project Actions
  const handleCreateProject = (name: string, description: string) => {
    const created = createNewProject(name, description);
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setActiveLogId(null);

    if (uid) {
      setSyncError(null);
      void createCloudProject(uid, created).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Could not create project in cloud.');
      });
    }
  };

  const handleUpdateProject = (updated: KlippioProject) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));

    if (uid) {
      const existingPending = pendingProjectSavesRef.current.get(updated.id);
      if (existingPending) {
        window.clearTimeout(existingPending.timer);
      }
      const timer = window.setTimeout(() => {
        pendingProjectSavesRef.current.delete(updated.id);
        void updateCloudProject(updated).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Could not save project changes.');
        });
      }, CLOUD_SAVE_DEBOUNCE_MS);
      pendingProjectSavesRef.current.set(updated.id, { timer, data: updated });
    }
  };

  const handleDeleteProject = (projectId: string) => {
    const pendingProj = pendingProjectSavesRef.current.get(projectId);
    if (pendingProj) {
      window.clearTimeout(pendingProj.timer);
      pendingProjectSavesRef.current.delete(projectId);
    }

    const childLogIds = logs.filter((l) => l.projectId === projectId).map((l) => l.id);
    for (const logId of childLogIds) {
      const pendingLog = pendingLogSavesRef.current.get(logId);
      if (pendingLog) {
        window.clearTimeout(pendingLog.timer);
        pendingLogSavesRef.current.delete(logId);
      }
    }

    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setLogs((prev) => prev.filter((l) => l.projectId !== projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
      setActiveLogId(null);
    }

    if (uid) {
      setSyncError(null);
      void deleteCloudProjectWithLogs(projectId, childLogIds).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Could not delete project from cloud.');
      });
    }
  };

  // Film Log Actions
  const handleAddLogs = (newLogs: FilmLog[]) => {
    if (newLogs.length === 0) return;
    setLogs((prev) => [...newLogs, ...prev]);
    if (activeProjectId) {
      const now = new Date().toISOString();
      setProjects((prev) =>
        prev.map((p) => (p.id === activeProjectId ? { ...p, updatedAt: now } : p)),
      );
    }

    if (uid) {
      setSyncError(null);
      void createCloudLogsBatch(uid, newLogs).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Could not save imported film logs.');
      });
    }
  };

  const handleCreateManualLog = () => {
    if (!activeProjectId) return;
    const blank = createBlankFilmLog(activeProjectId);
    setLogs((prev) => [blank, ...prev]);
    const now = new Date().toISOString();
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProjectId ? { ...p, updatedAt: now } : p)),
    );
    setActiveLogId(blank.id);

    if (uid) {
      setSyncError(null);
      void createCloudLog(uid, blank).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Could not create film log in cloud.');
      });
    }
  };

  const handleUpdateLog = (updated: FilmLog) => {
    setLogs((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));

    if (uid) {
      const existingPending = pendingLogSavesRef.current.get(updated.id);
      if (existingPending) {
        window.clearTimeout(existingPending.timer);
      }
      const timer = window.setTimeout(() => {
        pendingLogSavesRef.current.delete(updated.id);
        void updateCloudLog(updated).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Could not save film log changes.');
        });
      }, CLOUD_SAVE_DEBOUNCE_MS);
      pendingLogSavesRef.current.set(updated.id, { timer, data: updated });
    }
  };

  const handleToggleFavorite = (logId: string) => {
    const target = logs.find((l) => l.id === logId);
    if (!target) return;
    const nextFavorite = !target.favorite;
    const now = new Date().toISOString();

    setLogs((prev) =>
      prev.map((l) => (l.id === logId ? { ...l, favorite: nextFavorite, updatedAt: now } : l)),
    );

    if (uid) {
      const pending = pendingLogSavesRef.current.get(logId);
      if (pending) {
        pending.data = { ...pending.data, favorite: nextFavorite, updatedAt: now };
      } else {
        void toggleCloudLogFavorite(logId, nextFavorite).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Could not update favorite status.');
        });
      }
    }
  };

  const handleDeleteLog = (logId: string) => {
    const pendingLog = pendingLogSavesRef.current.get(logId);
    if (pendingLog) {
      window.clearTimeout(pendingLog.timer);
      pendingLogSavesRef.current.delete(logId);
    }

    setLogs((prev) => prev.filter((l) => l.id !== logId));
    if (activeLogId === logId) {
      setActiveLogId(null);
    }

    if (uid) {
      setSyncError(null);
      void deleteCloudLog(logId).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'Could not delete film log from cloud.');
      });
    }
  };

  // PDF Export Actions
  const openProjectPdfExport = (filter?: ClipFilterState, sortBy?: ClipSortKey) => {
    if (!activeProject) return;
    setPdfLockedLogId(null);
    setPdfInitialFilter(filter ?? null);
    setPdfInitialSortBy(sortBy ?? 'newest');
    setPdfModalOpen(true);
  };

  const openSingleLogPdfExport = (logId: string) => {
    if (!activeProject) return;
    setPdfLockedLogId(logId);
    setPdfInitialFilter(null);
    setPdfInitialSortBy('newest');
    setPdfModalOpen(true);
  };

  const handleTriggerExport = (config: PdfExportConfig) => {
    if (!activeProject) return;
    setPdfModalOpen(false);
    setPrintPayload({
      project: activeProject,
      logs: activeProjectLogs,
      config,
    });
  };

  // Launch browser print dialog cleanly after PrintSheet mounts and web fonts are ready
  useEffect(() => {
    if (!printPayload) return;

    let cancelled = false;
    const fontsReady =
      typeof document !== 'undefined' && 'fonts' in document
        ? document.fonts.ready
        : Promise.resolve();

    const triggerPrint = () => {
      if (cancelled) return;
      window.requestAnimationFrame(() => {
        if (cancelled) return;
        window.requestAnimationFrame(() => {
          if (!cancelled) {
            window.print();
          }
        });
      });
    };

    void fontsReady.then(triggerPrint, triggerPrint);

    return () => {
      cancelled = true;
    };
  }, [printPayload]);

  const userInitials = (user?.displayName || user?.email || 'K')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s.charAt(0).toUpperCase())
    .join('');

  return (
    <>
      <div className="no-print h-screen flex flex-col bg-m3-surface text-m3-on-surface overflow-hidden">
        {/* Seamless Frameless Material You Top Bar (NO icon to the left of Klippio) */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 bg-m3-surface shrink-0 z-20">
          {/* Brand Wordmark + Contextual Breadcrumb */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                void flushPendingSaves();
                setActiveLogId(null);
                setActiveProjectId(null);
              }}
              className="font-brand font-light text-2xl sm:text-[1.65rem] leading-none tracking-normal text-m3-on-surface hover:text-m3-primary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Klippio
            </button>

            {activeProject && (
              <div className="hidden sm:flex items-center gap-1.5 min-w-0 text-xs text-m3-on-surface-variant">
                <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" strokeWidth={2} />
                <button
                  type="button"
                  onClick={() => {
                    void flushPendingSaves();
                    setActiveLogId(null);
                  }}
                  className={`truncate max-w-[200px] md:max-w-[280px] transition-colors cursor-pointer ${
                    activeLog ? 'hover:text-m3-on-surface' : 'font-bold text-m3-on-surface'
                  }`}
                >
                  {activeProject.name}
                </button>
                {activeLog && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" strokeWidth={2} />
                    <span className="font-bold text-m3-on-surface truncate max-w-[220px]">
                      {activeLog.title || activeLog.filename || 'Untitled clip'}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Actions: PWA Install + Account Sign-In/Avatar + Help + Settings */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            {user ? (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title={user.email || user.displayName || 'Account'}
                aria-label="Account and cloud sync"
                className="min-h-[40px] pl-1.5 pr-3 py-1 rounded-full bg-m3-surface-container hover:bg-m3-surface-high text-xs font-bold text-m3-on-surface inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user.photoURL && !avatarError ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-7 h-7 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center text-[11px] font-bold shrink-0">
                    {userInitials}
                  </span>
                )}
                <span className="hidden md:inline max-w-[120px] truncate">
                  {user.displayName?.split(' ')[0] || 'Synced'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                aria-label="Sign in with Google"
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-m3-primary-container text-m3-on-primary-container text-xs font-bold inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Cloud className="w-4 h-4" strokeWidth={2} />
                <span>{signingIn ? 'Signing in...' : 'Sign in'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setInfoModalSection('how-it-works')}
              title="Så funkar det"
              aria-label="Hjälp – Så funkar det"
              className="min-h-[40px] px-3 py-2 rounded-full bg-m3-surface-container text-xs font-bold text-m3-on-surface inline-flex items-center gap-1.5 hover:bg-m3-surface-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-primary/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-m3-on-surface-variant" strokeWidth={2} />
              <span className="hidden sm:inline">Hjälp</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="min-h-[40px] px-3.5 py-2 rounded-full bg-m3-surface-container text-xs font-bold text-m3-on-surface inline-flex items-center gap-2 hover:bg-m3-surface-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-primary/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-4 h-4 text-m3-on-surface-variant" strokeWidth={2} />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </header>

        {/* Frameless Full-Canvas Workspace */}
        <main className="flex-1 min-h-0 overflow-y-auto bg-m3-surface flex flex-col">
          <div className="flex-1">
            {/* Local -> Cloud migration banner when signed in with local browser data */}
            {user && pendingLocalCount > 0 && (
              <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-6">
                <div className="p-4 rounded-2xl bg-m3-primary-container/65 text-m3-on-primary-container flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs">
                    <CloudUpload className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span>
                      You have locally saved projects or film logs in this browser. Sync them to
                      your cloud account so they appear on all your devices?
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleDismissLocalMigration}
                      className="px-3.5 py-1.5 text-xs font-bold rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      Skip
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMigrateLocalToCloud()}
                      disabled={migratingLocal}
                      className="px-4 py-1.5 text-xs font-bold rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
                    >
                      {migratingLocal ? 'Syncing...' : 'Sync to cloud'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Auth or Cloud Sync Error Alert */}
            {(authError || syncError) && (
              <div role="alert" className="max-w-5xl mx-auto px-5 sm:px-8 pt-6">
                <div className="px-4 py-3 rounded-2xl bg-[#FEF2F2] dark:bg-[#DC2626]/15 text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-center justify-between gap-3">
                  <span>{authError || `Cloud sync error: ${syncError}`}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setSyncError(null);
                    }}
                    className="font-bold underline shrink-0 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {loadingCloud ? (
              <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 space-y-5 animate-pulse">
                <div className="h-8 w-52 rounded-full bg-m3-surface-container" />
                <div className="h-12 w-full rounded-full bg-m3-search" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="h-40 rounded-3xl bg-m3-surface-container-low" />
                  <div className="h-40 rounded-3xl bg-m3-surface-container-low" />
                  <div className="h-40 rounded-3xl bg-m3-surface-container-low" />
                </div>
              </div>
            ) : !activeProject ? (
              <ProjectsHome
                projects={projects}
                logs={logs}
                viewMode={projectsViewMode}
                onChangeViewMode={setProjectsViewMode}
                onOpenProject={(projectId) => {
                  setActiveProjectId(projectId);
                  setActiveLogId(null);
                }}
                onCreateProject={handleCreateProject}
                onDeleteProject={handleDeleteProject}
              />
            ) : activeLog ? (
              <FilmLogDetailView
                project={activeProject}
                log={activeLog}
                suggestedPeople={projectPeopleSuggestions}
                onBackToProject={() => {
                  void flushPendingSaves();
                  setActiveLogId(null);
                }}
                onUpdateLog={handleUpdateLog}
                onDeleteLog={handleDeleteLog}
                onOpenPdfExport={() => openSingleLogPdfExport(activeLog.id)}
              />
            ) : (
              <ProjectWorkspace
                project={activeProject}
                logs={activeProjectLogs}
                density={density}
                viewMode={clipsViewMode}
                onChangeViewMode={setClipsViewMode}
                onBackToProjects={() => {
                  void flushPendingSaves();
                  setActiveLogId(null);
                  setActiveProjectId(null);
                }}
                onUpdateProject={handleUpdateProject}
                onAddLogs={handleAddLogs}
                onCreateManualLog={handleCreateManualLog}
                onOpenLog={(logId) => {
                  void flushPendingSaves();
                  setActiveLogId(logId);
                }}
                onToggleFavorite={handleToggleFavorite}
                onOpenPdfExport={openProjectPdfExport}
              />
            )}
          </div>
          <AppFooter onOpenSection={setInfoModalSection} />
        </main>
      </div>

      {/* Offline Status Toast */}
      <div className="no-print">
        <OfflineIndicator />
      </div>

      {/* User Info, Privacy, Terms & Contact Modal */}
      <AppInfoModal
        section={infoModalSection}
        onChangeSection={setInfoModalSection}
        onClose={() => setInfoModalSection(null)}
      />

      {/* Settings Dialog */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        user={user}
        signingIn={signingIn}
        authError={authError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        themePref={themePref}
        resolvedTheme={resolvedTheme}
        onChangeThemePref={setThemePref}
        m3Seed={m3Seed}
        onChangeM3Seed={setM3Seed}
        density={density}
        onChangeDensity={setDensity}
        projectCount={projects.length}
        logCount={logs.length}
      />

      {/* PDF Export Configuration Dialog */}
      <PdfExportModal
        open={pdfModalOpen}
        project={activeProject}
        logs={activeProjectLogs}
        lockedSingleLogId={pdfLockedLogId}
        initialFilter={pdfInitialFilter}
        initialSortBy={pdfInitialSortBy}
        onClose={() => setPdfModalOpen(false)}
        onTriggerExport={handleTriggerExport}
      />

      {/* Dedicated Landscape A4 Print View (visible only during print / Save as PDF) */}
      {printPayload && (
        <PrintSheet
          project={printPayload.project}
          logs={printPayload.logs}
          config={printPayload.config}
        />
      )}
    </>
  );
}

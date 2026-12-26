import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Clapperboard,
  CloudUpload,
  Download,
  Edit3,
  FolderPlus,
  Menu,
  Search,
  Settings,
  Star,
  X,
} from 'lucide-react';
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
  createClip,
  createProject,
  deleteClip,
  deleteProject,
  loadUserPreferences,
  migrateLocalDataToCloud,
  saveUserPreferences,
  subscribeToClips,
  subscribeToProjects,
  toggleClipFavorite,
  updateClip,
  updateProject,
} from './lib/clipService';
import {
  buildLocalClip,
  buildLocalProject,
  clearLocalArchive,
  readLocalClips,
  readLocalPreferences,
  readLocalProjects,
  writeLocalClips,
  writeLocalPreferences,
  writeLocalProjects,
} from './lib/localArchive';
import {
  CLIP_RATINGS,
  DEFAULT_PREFERENCES,
  RATING_LABELS,
  exportClipsToCsv,
  formatSecondsToDuration,
  formatSwedishDateFull,
  formatSwedishDateShort,
  formatSwedishMonth,
  parseDurationToSeconds,
  sanitizeClipInput,
  sanitizeProjectInput,
  type ClipRating,
  type FilmClip,
  type FilmClipInput,
  type FilmProject,
  type FilmProjectInput,
  type UserPreferencesInput,
} from './types/clip';
import { Sidebar } from './components/Sidebar';
import { ClipFormModal } from './components/ClipFormModal';
import { ClipInspector } from './components/ClipInspector';
import { ProjectsView } from './components/ProjectsView';
import { TimelineView } from './components/TimelineView';
import { ProjectModal } from './components/ProjectModal';
import { SettingsModal } from './components/SettingsModal';
import { FloatingActionMenu, type FabAction } from './components/FloatingActionMenu';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

type ActiveTab = 'clips' | 'timeline' | 'projects' | 'favorites';
type SortMode = 'newest' | 'oldest' | 'filename';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [themePref, setThemePref] = useState<ThemePreference>(() => readStoredThemePref());
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(() => getSystemTheme());
  const [m3Seed, setM3Seed] = useState<M3SeedId>(() => readStoredM3Seed());
  const [density, setDensity] = useState<DensityMode>(() => readStoredDensity());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const resolvedTheme: 'light' | 'dark' = themePref === 'system' ? systemTheme : themePref;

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
      const shellColor = getComputedStyle(root).getPropertyValue('--m3-shell').trim();
      if (shellColor) {
        themeMeta.setAttribute('content', shellColor);
      }
    }
    try {
      window.localStorage.setItem(THEME_PREF_KEY, themePref);
      window.localStorage.setItem(M3_SEED_KEY, m3Seed);
      window.localStorage.setItem(DENSITY_KEY, density);
    } catch {
      // Ignore storage errors
    }
  }, [themePref, resolvedTheme, m3Seed, density]);

  const [clips, setClips] = useState<FilmClip[]>(() => readLocalClips());
  const [projects, setProjects] = useState<FilmProject[]>(() => readLocalProjects());
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<UserPreferencesInput>(() =>
    readLocalPreferences(),
  );
  const [prefsExist, setPrefsExist] = useState(false);

  const [pendingLocalCount, setPendingLocalCount] = useState(0);
  const [migratingLocal, setMigratingLocal] = useState(false);

  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => {
    const initialProjects = readLocalProjects().filter((p) => !p.archived);
    return initialProjects[0]?.id ?? null;
  });
  const [userSelectedAllProjects, setUserSelectedAllProjects] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('clips');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [cameraFilter, setCameraFilter] = useState<string>('all');
  const [ratingFilter, setRatingFilter] = useState<ClipRating | 'all'>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  const [fabOpen, setFabOpen] = useState(false);

  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [clipModalOpen, setClipModalOpen] = useState(false);
  const [clipModalMode, setClipModalMode] = useState<'create' | 'duplicate'>('create');
  const [clipModalInitial, setClipModalInitial] = useState<
    Partial<FilmClipInput> | undefined
  >(undefined);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<FilmProject | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        const localProjs = readLocalProjects();
        const localClips = readLocalClips();
        setProjects(localProjs);
        setClips(localClips);
        setPreferences(readLocalPreferences());
        setPendingLocalCount(0);
        setLoadingCloud(false);
        setSyncError(null);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingCloud(true);
    setSyncError(null);

    const localProjects = readLocalProjects();
    const localClips = readLocalClips();
    if (localProjects.length > 0 || localClips.length > 0) {
      setPendingLocalCount(localProjects.length + localClips.length);
    }

    const unsubClips = subscribeToClips(
      uid,
      (items) => {
        setClips(items);
        setLoadingCloud(false);
      },
      (err) => {
        setSyncError(err.message);
        setLoadingCloud(false);
      },
    );

    const unsubProjects = subscribeToProjects(
      uid,
      (items) => {
        setProjects(items);
      },
      (err) => setSyncError(err.message),
    );

    void loadUserPreferences(uid)
      .then(({ data, exists }) => {
        setPreferences(data);
        setPrefsExist(exists);
      })
      .catch(() => {
        setPreferences({ ...DEFAULT_PREFERENCES });
      });

    return () => {
      unsubClips();
      unsubProjects();
    };
  }, [authReady, uid]);

  useEffect(() => {
    const activeOnes = projects.filter((p) => !p.archived);
    if (activeOnes.length === 0) {
      setActiveProjectId(null);
      return;
    }
    if (userSelectedAllProjects) return;
    const stillExists = activeProjectId && projects.some((p) => p.id === activeProjectId);
    if (!stillExists) {
      setActiveProjectId(activeOnes[0].id);
    }
  }, [projects, activeProjectId, userSelectedAllProjects]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (
        e.key === '/' &&
        !isInput &&
        !clipModalOpen &&
        !projectModalOpen &&
        !settingsOpen &&
        !fabOpen
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clipModalOpen, projectModalOpen, settingsOpen, fabOpen]);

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
    await signOut(auth);
  };

  const handleMigrateLocalToCloud = async () => {
    if (!uid || migratingLocal) return;
    setMigratingLocal(true);
    setSyncError(null);
    try {
      const localProjs = readLocalProjects();
      const localClips = readLocalClips();
      await migrateLocalDataToCloud(uid, localProjs, localClips);
      clearLocalArchive();
      setPendingLocalCount(0);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Could not sync local clips.');
    } finally {
      setMigratingLocal(false);
    }
  };

  const handleDismissLocalMigration = () => {
    clearLocalArchive();
    setPendingLocalCount(0);
  };

  const projectMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of projects) m.set(p.id, p.name);
    return m;
  }, [projects]);

  const activeProject = useMemo(
    () => (activeProjectId ? projects.find((p) => p.id === activeProjectId) ?? null : null),
    [projects, activeProjectId],
  );

  const projectScopedClips = useMemo(() => {
    if (!activeProjectId) return clips;
    return clips.filter((c) => c.projectId === activeProjectId);
  }, [clips, activeProjectId]);

  const scopedTags = useMemo(() => {
    const set = new Set<string>();
    for (const c of projectScopedClips) {
      for (const t of c.tags) set.add(t);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'en'));
  }, [projectScopedClips]);

  const scopedCameras = useMemo(() => {
    const set = new Set<string>();
    for (const c of projectScopedClips) {
      if (c.camera.trim()) set.add(c.camera.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'en'));
  }, [projectScopedClips]);

  const filteredClips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projectScopedClips.filter((clip) => {
      if (activeTab === 'favorites' && !clip.favorite) return false;
      if (selectedDate && clip.shootDate !== selectedDate) return false;
      if (!selectedDate && selectedMonth && !clip.shootDate.startsWith(selectedMonth)) {
        return false;
      }
      if (cameraFilter !== 'all' && clip.camera !== cameraFilter) return false;
      if (ratingFilter !== 'all' && clip.rating !== ratingFilter) return false;
      if (selectedTags.length > 0 && !selectedTags.every((t) => clip.tags.includes(t))) {
        return false;
      }
      if (q) {
        const projName = clip.projectId ? projectMap.get(clip.projectId) ?? '' : '';
        const haystack = [
          clip.filename,
          clip.title,
          clip.shootDate,
          clip.scene,
          clip.take,
          clip.roll,
          clip.camera,
          clip.lens,
          clip.resolution,
          clip.fps,
          clip.codec,
          clip.audio,
          clip.location,
          clip.storagePath,
          clip.notes,
          projName,
          RATING_LABELS[clip.rating],
          ...clip.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortMode === 'filename') {
        return a.filename.localeCompare(b.filename, 'en');
      }
      const keyA = `${a.shootDate}T${a.shootTime || '00:00'}_${a.filename}`;
      const keyB = `${b.shootDate}T${b.shootTime || '00:00'}_${b.filename}`;
      return sortMode === 'newest' ? keyB.localeCompare(keyA) : keyA.localeCompare(keyB);
    });

    return list;
  }, [
    projectScopedClips,
    activeTab,
    selectedDate,
    selectedMonth,
    cameraFilter,
    ratingFilter,
    selectedTags,
    searchQuery,
    sortMode,
    projectMap,
  ]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{ date: string; clips: FilmClip[]; totalSeconds: number }> = [];
    const map = new Map<string, FilmClip[]>();
    for (const clip of filteredClips) {
      const key = clip.shootDate || 'Unknown date';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(clip);
    }
    for (const [date, dateClips] of map.entries()) {
      const totalSeconds = dateClips.reduce(
        (acc, c) => acc + parseDurationToSeconds(c.duration),
        0,
      );
      groups.push({ date, clips: dateClips, totalSeconds });
    }
    if (sortMode === 'filename') {
      groups.sort((a, b) => b.date.localeCompare(a.date));
    }
    return groups;
  }, [filteredClips, sortMode]);

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) ?? null,
    [clips, selectedClipId],
  );

  const handleSelectProject = (projectId: string | null) => {
    setActiveProjectId(projectId);
    setUserSelectedAllProjects(projectId === null);
    setSelectedMonth(null);
    setSelectedDate(null);
    setSelectedTags([]);
    setCameraFilter('all');
    setRatingFilter('all');
    setSelectedClipId(null);
    if (activeTab === 'projects') setActiveTab('clips');
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      selectedMonth ||
      selectedDate ||
      selectedTags.length > 0 ||
      cameraFilter !== 'all' ||
      ratingFilter !== 'all',
  );

  const clearSubFilters = () => {
    setSearchQuery('');
    setSelectedMonth(null);
    setSelectedDate(null);
    setSelectedTags([]);
    setCameraFilter('all');
    setRatingFilter('all');
  };

  const toggleTagFilter = (tag: string) => {
    setActiveTab((prev) => (prev === 'projects' ? 'clips' : prev));
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleCreateProject = async (input: FilmProjectInput): Promise<string> => {
    if (uid) {
      const newId = await createProject(uid, input);
      setActiveProjectId(newId);
      setUserSelectedAllProjects(false);
      return newId;
    }
    const created = buildLocalProject(input);
    setProjects((prev) => {
      const next = [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'en'));
      writeLocalProjects(next);
      return next;
    });
    setActiveProjectId(created.id);
    setUserSelectedAllProjects(false);
    return created.id;
  };

  const handleUpdateProject = async (projectId: string, input: FilmProjectInput) => {
    if (uid) {
      await updateProject(projectId, input);
      return;
    }
    const sanitized = sanitizeProjectInput(input);
    setProjects((prev) => {
      const next = prev
        .map((p) => (p.id === projectId ? { ...p, ...sanitized } : p))
        .sort((a, b) => a.name.localeCompare(b.name, 'en'));
      writeLocalProjects(next);
      return next;
    });
  };

  const handleDeleteProject = async (projectId: string) => {
    if (uid) {
      await deleteProject(projectId);
    } else {
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== projectId);
        writeLocalProjects(next);
        return next;
      });
    }
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
      setUserSelectedAllProjects(false);
    }
  };

  const handleCreateClip = async (input: FilmClipInput) => {
    if (uid) {
      const newId = await createClip(uid, input);
      setSelectedClipId(newId);
      if (input.projectId) {
        setActiveProjectId(input.projectId);
        setUserSelectedAllProjects(false);
      }
      if (activeTab === 'projects') setActiveTab('clips');
      return;
    }
    const created = buildLocalClip(input);
    setClips((prev) => {
      const next = [created, ...prev];
      writeLocalClips(next);
      return next;
    });
    setSelectedClipId(created.id);
    if (input.projectId) {
      setActiveProjectId(input.projectId);
      setUserSelectedAllProjects(false);
    }
    if (activeTab === 'projects') setActiveTab('clips');
  };

  const handleSaveClip = async (clipId: string, input: FilmClipInput) => {
    if (uid) {
      await updateClip(clipId, input);
      return;
    }
    const sanitized = sanitizeClipInput(input);
    setClips((prev) => {
      const next = prev.map((c) => (c.id === clipId ? { ...c, ...sanitized } : c));
      writeLocalClips(next);
      return next;
    });
  };

  const handleToggleFavorite = async (clip: FilmClip, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (uid) {
      await toggleClipFavorite(clip.id, !clip.favorite);
      return;
    }
    setClips((prev) => {
      const next = prev.map((c) =>
        c.id === clip.id ? { ...c, favorite: !c.favorite } : c,
      );
      writeLocalClips(next);
      return next;
    });
  };

  const handleDeleteClip = async (clipId: string) => {
    if (uid) {
      await deleteClip(clipId);
    } else {
      setClips((prev) => {
        const next = prev.filter((c) => c.id !== clipId);
        writeLocalClips(next);
        return next;
      });
    }
    if (selectedClipId === clipId) setSelectedClipId(null);
  };

  const handleSavePreferences = async (prefs: UserPreferencesInput) => {
    if (uid) {
      await saveUserPreferences(uid, prefs, prefsExist);
      setPreferences(prefs);
      setPrefsExist(true);
      return;
    }
    writeLocalPreferences(prefs);
    setPreferences(prefs);
  };

  const openLogClipModal = () => {
    setClipModalMode('create');
    setClipModalInitial({
      projectId: activeProjectId ?? projects.find((p) => !p.archived)?.id ?? '',
      shootDate: selectedDate ?? undefined,
    });
    setClipModalOpen(true);
  };

  const openDuplicateModal = (clip: FilmClip) => {
    setClipModalMode('duplicate');
    setClipModalInitial({
      projectId: clip.projectId || activeProjectId || '',
      shootDate: clip.shootDate,
      scene: clip.scene,
      roll: clip.roll,
      camera: clip.camera,
      lens: clip.lens,
      resolution: clip.resolution,
      fps: clip.fps,
      codec: clip.codec,
      iso: clip.iso,
      shutter: clip.shutter,
      aperture: clip.aperture,
      audio: clip.audio,
      location: clip.location,
      storagePath: clip.storagePath,
      tags: [...clip.tags],
      rating: 'usable',
      favorite: false,
    });
    setClipModalOpen(true);
  };

  const handleExportCsv = () => {
    const csv = exportClipsToCsv(filteredClips, projectMap);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = (activeProject?.name || 'all-projects')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/(^-|-$)/g, '');
    link.href = url;
    link.download = `klippio-${safeName}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const totalFilteredDuration = filteredClips.reduce(
    (sum, c) => sum + parseDurationToSeconds(c.duration),
    0,
  );
  const activeProjectsCount = projects.filter((p) => !p.archived).length;
  const projectDaysCount = new Set(
    projectScopedClips.map((c) => c.shootDate).filter(Boolean),
  ).size;

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'clips', label: 'Film Log' },
    { id: 'timeline', label: 'Timeline' },
    { id: 'projects', label: 'Projects' },
    { id: 'favorites', label: 'Favorites' },
  ];

  const fabActions: FabAction[] = [
    ...(filteredClips.length > 0
      ? [
          {
            id: 'export-csv',
            label: 'Export CSV',
            icon: Download,
            onClick: handleExportCsv,
          },
        ]
      : []),
    {
      id: 'new-project',
      label: 'New project',
      icon: FolderPlus,
      primary: activeProjectsCount === 0,
      onClick: () => {
        setEditingProject(null);
        setProjectModalOpen(true);
      },
    },
    {
      id: 'log-clip',
      label: 'Log film clip',
      icon: Clapperboard,
      primary: activeProjectsCount > 0,
      onClick: openLogClipModal,
    },
  ];

  return (
    <div className="h-screen flex flex-col bg-m3-shell text-m3-on-surface overflow-hidden">
      {/* Seamless Borderless Google Drive Top Bar (zero lines!) */}
      <header className="h-16 px-4 sm:px-6 flex items-center justify-between gap-8 bg-m3-shell shrink-0 z-20">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open project menu"
            className="lg:hidden p-2 -ml-1 rounded-full text-m3-on-surface-variant hover:bg-m3-surface-container cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('clips');
              clearSubFilters();
            }}
            className="font-brand font-light text-2xl sm:text-[1.65rem] leading-none tracking-normal text-m3-on-surface hover:text-m3-primary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Klippio
          </button>
        </div>

        {/* Zone 2: Clean Borderless Single-Line Nav Links (zero lines/underlines) */}
        <nav className="hidden md:flex items-center gap-2 text-xs">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-4 py-2 text-xs font-bold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-m3-primary-container text-m3-on-primary-container'
                    : 'text-m3-on-surface-variant hover:bg-m3-surface-container hover:text-m3-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: PWA Install + Scriptio-style Settings Action */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="min-h-[40px] px-3.5 py-2 rounded-full bg-m3-surface-container text-xs font-bold text-m3-on-surface inline-flex items-center gap-2 hover:bg-m3-surface-high transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-m3-on-surface-variant" strokeWidth={2} />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* Mobile View Tabs (<md, borderless tonal) */}
      <div className="flex md:hidden items-center justify-around bg-m3-shell px-3 pb-2.5 gap-1 shrink-0">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-1.5 px-3 text-xs rounded-full whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-m3-primary-container text-m3-on-primary-container font-medium'
                  : 'text-m3-on-surface-variant hover:bg-m3-surface-container'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Google Drive Shell + Floating Rounded Sheets */}
      <div className="flex-1 flex min-h-0 overflow-hidden lg:pr-4 lg:pb-4 gap-3">
        <Sidebar
          user={user}
          signingIn={signingIn}
          authError={authError}
          clips={clips}
          projectScopedClips={projectScopedClips}
          projects={projects}
          activeProjectId={activeProjectId}
          selectedMonth={selectedMonth}
          selectedDate={selectedDate}
          selectedTags={selectedTags}
          onSelectProject={handleSelectProject}
          onOpenNewProject={() => {
            setEditingProject(null);
            setProjectModalOpen(true);
          }}
          onSelectAllDates={() => {
            setSelectedMonth(null);
            setSelectedDate(null);
            if (activeTab === 'projects') setActiveTab('clips');
          }}
          onSelectMonth={(month) => {
            setSelectedDate(null);
            setSelectedMonth(month);
            if (activeTab === 'projects') setActiveTab('clips');
          }}
          onSelectDate={(date) => {
            setSelectedMonth(null);
            setSelectedDate(date);
            if (activeTab === 'projects') setActiveTab('clips');
          }}
          onToggleTag={toggleTagFilter}
          resolvedTheme={resolvedTheme}
          m3Seed={m3Seed}
          onOpenSettings={() => setSettingsOpen(true)}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        {/* Floating Borderless White Sheet (Google Drive Canvas) */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto bg-m3-sheet rounded-t-[20px] lg:rounded-[20px]">
          {/* Optional Local -> Cloud sync banner */}
          {user && pendingLocalCount > 0 && (
            <div className="max-w-4xl mx-auto px-6 sm:px-8 pt-6">
              <div className="p-4 rounded-2xl bg-m3-primary-container/60 text-m3-on-primary-container flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs sm:text-sm">
                  <CloudUpload className="w-4 h-4 shrink-0" />
                  <span>
                    You have locally saved projects or clips in this browser. Would you like to
                    transfer them to your cloud account?
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDismissLocalMigration}
                    className="px-3 py-1.5 text-xs font-medium rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleMigrateLocalToCloud()}
                    disabled={migratingLocal}
                    className="px-4 py-1.5 text-xs font-medium rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  >
                    {migratingLocal ? 'Syncing...' : 'Sync to cloud'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {syncError && (
            <div role="alert" className="max-w-4xl mx-auto px-6 sm:px-8 pt-6">
              <div className="px-4 py-3 rounded-2xl bg-[#FEF2F2] dark:bg-[#DC2626]/15 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
                Could not sync with cloud: {syncError}
              </div>
            </div>
          )}

          {activeTab === 'projects' ? (
            <ProjectsView
              projects={projects}
              clips={clips}
              preferences={preferences}
              onCreateProject={async (input) => {
                await handleCreateProject(input);
              }}
              onUpdateProject={handleUpdateProject}
              onEditProjectModal={(proj) => {
                setEditingProject(proj);
                setProjectModalOpen(true);
              }}
              onDeleteProject={handleDeleteProject}
              onOpenProjectClips={(projectId) => handleSelectProject(projectId)}
              onSavePreferences={handleSavePreferences}
            />
          ) : activeTab === 'timeline' ? (
            <TimelineView
              projectName={activeProject?.name ?? null}
              clips={filteredClips}
              selectedClipId={selectedClipId}
              onSelectClip={(clip) => setSelectedClipId(clip.id)}
              onFilterByDate={(date) => {
                setSelectedMonth(null);
                setSelectedDate(date);
                setActiveTab('clips');
              }}
            />
          ) : (
            /* Main Project-First Filmlogg Canvas */
            <div className="max-w-4xl mx-auto px-6 sm:px-8 py-6 sm:py-7">
              {loadingCloud ? (
                <div className="space-y-5 animate-pulse">
                  <div className="h-8 w-56 rounded-full bg-m3-surface-container" />
                  <div className="h-12 w-full rounded-full bg-m3-search" />
                  <div className="h-24 w-full rounded-2xl bg-m3-shell" />
                  <div className="h-24 w-full rounded-2xl bg-m3-shell" />
                </div>
              ) : (
                <>
                  {/* Active Project Header */}
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-m3-on-surface-variant mb-1">
                        <span>{activeProject ? 'Project' : 'Overview'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {projectScopedClips.length}{' '}
                          {projectScopedClips.length === 1 ? 'clip' : 'clips'}
                        </span>
                        {projectDaysCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {projectDaysCount} {projectDaysCount === 1 ? 'day' : 'days'}
                            </span>
                          </>
                        )}
                      </div>
                      <h1 className="font-editorial text-2xl sm:text-[1.75rem] font-medium text-m3-on-surface tracking-tight truncate">
                        {activeProject ? activeProject.name : 'All projects'}
                      </h1>
                      {activeProject?.description && (
                        <p className="text-sm text-m3-on-surface-variant mt-1 max-w-2xl">
                          {activeProject.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {activeProject && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProject(activeProject);
                            setProjectModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full bg-m3-surface-container text-m3-on-surface hover:bg-m3-surface-high transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                      {filteredClips.length > 0 && (
                        <button
                          type="button"
                          onClick={handleExportCsv}
                          title="Export visible clips as CSV"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full bg-m3-surface-container text-m3-on-surface hover:bg-m3-surface-high transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>CSV</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Google Drive Signature Borderless Search Bar & Tonal Filters */}
                  <div className="space-y-3 mb-7">
                    <div className="relative">
                      <Search className="w-4 h-4 text-m3-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          activeProject
                            ? `Search in ${activeProject.name}`
                            : 'Search all film clips, tags, and metadata'
                        }
                        aria-label="Search film clips"
                        className="w-full h-12 pl-11 pr-10 text-sm rounded-full bg-m3-search text-m3-on-surface placeholder:text-m3-on-surface-variant/80 focus:outline-none focus:bg-m3-sheet focus:shadow-[0_1px_3px_0_rgba(0,0,0,0.16),0_4px_8px_3px_rgba(0,0,0,0.06)] transition-all"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-m3-on-surface-variant hover:bg-m3-surface-high cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Borderless Tonal Dropdown Filters */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {scopedCameras.length > 0 && (
                          <select
                            value={cameraFilter}
                            onChange={(e) => setCameraFilter(e.target.value)}
                            aria-label="Filter by camera"
                            className="h-9 px-3.5 text-xs font-medium rounded-full bg-m3-surface-container hover:bg-m3-surface-high text-m3-on-surface focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-colors cursor-pointer"
                          >
                            <option value="all">All cameras</option>
                            {scopedCameras.map((cam) => (
                              <option key={cam} value={cam}>
                                {cam}
                              </option>
                            ))}
                          </select>
                        )}

                        <select
                          value={ratingFilter}
                          onChange={(e) =>
                            setRatingFilter(e.target.value as ClipRating | 'all')
                          }
                          aria-label="Filter by rating"
                          className="h-9 px-3.5 text-xs font-medium rounded-full bg-m3-surface-container hover:bg-m3-surface-high text-m3-on-surface focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-colors cursor-pointer"
                        >
                          <option value="all">All ratings</option>
                          {CLIP_RATINGS.map((r) => (
                            <option key={r} value={r}>
                              {RATING_LABELS[r]}
                            </option>
                          ))}
                        </select>

                        <select
                          value={sortMode}
                          onChange={(e) => setSortMode(e.target.value as SortMode)}
                          aria-label="Sort clips"
                          className="h-9 px-3.5 text-xs font-medium rounded-full bg-m3-surface-container hover:bg-m3-surface-high text-m3-on-surface focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-colors cursor-pointer"
                        >
                          <option value="newest">Newest first</option>
                          <option value="oldest">Oldest first</option>
                          <option value="filename">Filename A–Z</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-m3-on-surface-variant">
                        <span className="font-mono tabular-nums font-medium text-m3-on-surface">
                          {filteredClips.length} shown
                        </span>
                        {totalFilteredDuration > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatSecondsToDuration(totalFilteredDuration)}
                            </span>
                          </>
                        )}
                        {selectedDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => setSelectedDate(null)}
                              className="inline-flex items-center gap-1 font-medium text-m3-primary hover:underline cursor-pointer"
                            >
                              <span>{formatSwedishDateShort(selectedDate)}</span>
                              <X className="w-3 h-3" />
                            </button>
                          </>
                        )}
                        {selectedMonth && !selectedDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => setSelectedMonth(null)}
                              className="inline-flex items-center gap-1 font-medium text-m3-primary hover:underline cursor-pointer"
                            >
                              <span>{formatSwedishMonth(selectedMonth)}</span>
                              <X className="w-3 h-3" />
                            </button>
                          </>
                        )}
                        {selectedTags.map((tag) => (
                          <React.Fragment key={tag}>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => toggleTagFilter(tag)}
                              className="inline-flex items-center gap-1 font-medium text-m3-primary hover:underline cursor-pointer"
                            >
                              <span>{tag}</span>
                              <X className="w-3 h-3" />
                            </button>
                          </React.Fragment>
                        ))}
                        {hasActiveFilters && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={clearSubFilters}
                              className="text-m3-on-surface-variant hover:text-m3-on-surface underline cursor-pointer"
                            >
                              Clear filters
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Clean Empty Clip Log State */}
                  {projectScopedClips.length === 0 ? (
                    <div className="my-16 text-center px-4">
                      <h2 className="font-editorial text-xl font-medium text-m3-on-surface">
                        {activeProject
                          ? `No logged clips in ${activeProject.name} yet`
                          : activeProjectsCount === 0
                            ? 'No projects or clips yet'
                            : 'No logged clips yet'}
                      </h2>
                      <p className="text-sm text-m3-on-surface-variant mt-2 max-w-md mx-auto">
                        {activeProjectsCount === 0
                          ? 'Use the + button in the corner to create a project or log your first film clip.'
                          : 'Use the + button in the corner to log a clip manually or read metadata from a video file.'}
                      </p>
                    </div>
                  ) : groupedByDate.length === 0 ? (
                    <div className="my-14 text-center">
                      <p className="font-editorial text-xl text-m3-on-surface">
                        No clips matched your filter
                      </p>
                      <p className="text-sm text-m3-on-surface-variant mt-2 mb-5">
                        Try a different search term or clear your active filters.
                      </p>
                      <button
                        type="button"
                        onClick={clearSubFilters}
                        className="px-5 py-2 text-xs font-medium rounded-full bg-m3-surface-container text-m3-on-surface hover:bg-m3-surface-high cursor-pointer"
                      >
                        Show all clips
                      </button>
                    </div>
                  ) : (
                    /* Airy Google Drive-Style Borderless Chronological List */
                    <div className="space-y-8 pb-24">
                      {groupedByDate.map((group) => (
                        <section key={group.date}>
                          <div className="flex items-baseline justify-between gap-4 mb-2 px-2">
                            <h2 className="font-editorial text-base font-medium text-m3-on-surface">
                              {formatSwedishDateFull(group.date)}
                            </h2>
                            <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-m3-on-surface-variant shrink-0">
                              <span>
                                {group.clips.length} {group.clips.length === 1 ? 'clip' : 'clips'}
                              </span>
                              {group.totalSeconds > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatSecondsToDuration(group.totalSeconds)}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            {group.clips.map((clip) => {
                              const isSelected = clip.id === selectedClipId;
                              const showProjectLabel = !activeProjectId && clip.projectId;
                              const projName = showProjectLabel
                                ? projectMap.get(clip.projectId) ?? ''
                                : '';

                              const techLine = [
                                clip.camera,
                                clip.lens,
                                [clip.resolution, clip.fps].filter(Boolean).join(' '),
                                clip.codec,
                                clip.location,
                              ].filter(Boolean);

                              return (
                                <div
                                  key={clip.id}
                                  onClick={() => setSelectedClipId(clip.id)}
                                  role="button"
                                  tabIndex={0}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      setSelectedClipId(clip.id);
                                    }
                                  }}
                                  className={`group px-3.5 sm:px-4 rounded-2xl flex items-start gap-3 transition-colors cursor-pointer ${
                                    density === 'compact' ? 'py-2' : 'py-3'
                                  } ${
                                    isSelected
                                      ? 'bg-m3-primary-container/55'
                                      : 'hover:bg-m3-surface-container'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => void handleToggleFavorite(clip, e)}
                                    aria-label={
                                      clip.favorite ? 'Remove from favorites' : 'Add to favorites'
                                    }
                                    className={`mt-0.5 p-1 -ml-1 rounded-full transition-colors shrink-0 cursor-pointer ${
                                      clip.favorite
                                        ? 'text-m3-tertiary'
                                        : 'text-m3-on-surface-variant/35 group-hover:text-m3-on-surface-variant hover:text-m3-tertiary'
                                    }`}
                                  >
                                    <Star
                                      className={`w-4 h-4 ${
                                        clip.favorite ? 'fill-current' : ''
                                      }`}
                                    />
                                  </button>

                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-baseline justify-between gap-3">
                                      <div className="flex items-baseline gap-2.5 min-w-0">
                                        <h3 className="text-sm font-medium text-m3-on-surface truncate">
                                          {clip.title}
                                        </h3>
                                        {clip.rating === 'select' && (
                                          <span className="text-xs font-medium text-m3-secondary shrink-0">
                                            Select
                                          </span>
                                        )}
                                        {clip.rating === 'reject' && (
                                          <span className="text-xs text-[#DC2626] dark:text-[#F87171] shrink-0">
                                            Reject
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-m3-on-surface-variant shrink-0">
                                        {clip.duration && <span>{clip.duration}</span>}
                                        {clip.shootTime && (
                                          <span className="hidden sm:inline text-m3-secondary/85">
                                            {clip.shootTime}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-m3-on-surface-variant">
                                      <span className="font-mono text-m3-on-surface">
                                        {clip.filename}
                                      </span>
                                      {projName && (
                                        <>
                                          <span aria-hidden="true" className="opacity-50">
                                            ·
                                          </span>
                                          <span>{projName}</span>
                                        </>
                                      )}
                                      {clip.scene && (
                                        <>
                                          <span aria-hidden="true" className="opacity-50">
                                            ·
                                          </span>
                                          <span>
                                            {clip.scene}
                                            {clip.take ? ` / ${clip.take}` : ''}
                                          </span>
                                        </>
                                      )}
                                      {techLine.map((meta, idx) => (
                                        <React.Fragment key={`${clip.id}-m-${idx}`}>
                                          <span aria-hidden="true" className="opacity-50">
                                            ·
                                          </span>
                                          <span>{meta}</span>
                                        </React.Fragment>
                                      ))}
                                    </div>

                                    {clip.tags.length > 0 && (
                                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-m3-on-surface-variant">
                                        {clip.tags.map((tag, idx) => (
                                          <React.Fragment key={tag}>
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                toggleTagFilter(tag);
                                              }}
                                              className={`hover:text-m3-primary transition-colors cursor-pointer ${
                                                selectedTags.includes(tag)
                                                  ? 'text-m3-primary font-medium'
                                                  : ''
                                              }`}
                                            >
                                              {tag}
                                            </button>
                                            {idx < clip.tags.length - 1 && (
                                              <span aria-hidden="true" className="opacity-40">
                                                ·
                                              </span>
                                            )}
                                          </React.Fragment>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </main>

        {/* Floating Companion Right Inspector Sheet (Google Drive Details Pane) */}
        {selectedClip && (
          <>
            <div className="hidden lg:block h-full">
              <ClipInspector
                clip={selectedClip}
                projects={projects}
                existingTags={scopedTags}
                onClose={() => setSelectedClipId(null)}
                onSave={handleSaveClip}
                onToggleFavorite={(clip) => handleToggleFavorite(clip)}
                onDuplicate={openDuplicateModal}
                onDelete={handleDeleteClip}
                onSelectTag={(tag) => toggleTagFilter(tag)}
              />
            </div>
            <div
              className="fixed inset-0 z-40 lg:hidden flex justify-end bg-black/40 backdrop-blur-[1px]"
              onClick={(e) => {
                if (e.target === e.currentTarget) setSelectedClipId(null);
              }}
            >
              <div className="w-full max-w-md h-full">
                <ClipInspector
                  clip={selectedClip}
                  projects={projects}
                  existingTags={scopedTags}
                  onClose={() => setSelectedClipId(null)}
                  onSave={handleSaveClip}
                  onToggleFavorite={(clip) => handleToggleFavorite(clip)}
                  onDuplicate={openDuplicateModal}
                  onDelete={handleDeleteClip}
                  onSelectTag={(tag) => {
                    toggleTagFilter(tag);
                    setSelectedClipId(null);
                  }}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Scriptio-style Floating Bottom-Right + Action Menu */}
      <FloatingActionMenu
        isOpen={fabOpen}
        onToggle={() => setFabOpen((prev) => !prev)}
        onClose={() => setFabOpen(false)}
        actions={fabActions}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Create / Duplicate Clip Modal */}
      <ClipFormModal
        open={clipModalOpen}
        onClose={() => setClipModalOpen(false)}
        onSubmit={handleCreateClip}
        onQuickCreateProject={handleCreateProject}
        projects={projects}
        activeProjectId={activeProjectId}
        existingTags={scopedTags}
        preferences={preferences}
        initialValues={clipModalInitial}
        mode={clipModalMode}
      />

      {/* Create / Edit Project Modal */}
      <ProjectModal
        open={projectModalOpen}
        project={editingProject}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
        }}
        onSubmit={async (input) => {
          if (editingProject) {
            await handleUpdateProject(editingProject.id, input);
          } else {
            await handleCreateProject(input);
          }
        }}
      />

      {/* Scriptio-style Settings Modal */}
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
        preferences={preferences}
        onSavePreferences={handleSavePreferences}
      />
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Settings } from 'lucide-react';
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
  createBlankFilmLog,
  createNewProject,
  loadFilmLogs,
  loadProjects,
  saveFilmLogs,
  saveProjects,
} from './lib/storage';
import type { FilmLog, KlippioProject, PdfExportConfig } from './types/klippio';
import { ProjectsHome } from './components/ProjectsHome';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { FilmLogDetailView } from './components/FilmLogDetailView';
import { PdfExportModal } from './components/PdfExportModal';
import { PrintSheet } from './components/PrintSheet';
import { SettingsModal } from './components/SettingsModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

interface PrintPayload {
  project: KlippioProject;
  logs: FilmLog[];
  config: PdfExportConfig;
}

export default function App() {
  // Material You Theme & Appearance State (preserved)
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

  // Local-First Data State
  const [projects, setProjects] = useState<KlippioProject[]>(() => loadProjects());
  const [logs, setLogs] = useState<FilmLog[]>(() => loadFilmLogs());

  // Navigation: Start (Projects) -> Project Workspace -> Film Log Detail
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeLogId, setActiveLogId] = useState<string | null>(null);

  // PDF Export Modal & Print Sheet State
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfLockedLogId, setPdfLockedLogId] = useState<string | null>(null);
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);

  // Persist projects and logs automatically
  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveFilmLogs(logs);
  }, [logs]);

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

  // Project Actions
  const handleCreateProject = (name: string, description: string) => {
    const created = createNewProject(name, description);
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setActiveLogId(null);
  };

  const handleUpdateProject = (updated: KlippioProject) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setLogs((prev) => prev.filter((l) => l.projectId !== projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
      setActiveLogId(null);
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
  };

  const handleUpdateLog = (updated: FilmLog) => {
    setLogs((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  };

  const handleToggleFavorite = (logId: string) => {
    const now = new Date().toISOString();
    setLogs((prev) =>
      prev.map((l) => (l.id === logId ? { ...l, favorite: !l.favorite, updatedAt: now } : l)),
    );
  };

  const handleDeleteLog = (logId: string) => {
    setLogs((prev) => prev.filter((l) => l.id !== logId));
    if (activeLogId === logId) {
      setActiveLogId(null);
    }
  };

  // PDF Export Actions
  const openProjectPdfExport = () => {
    if (!activeProject) return;
    setPdfLockedLogId(null);
    setPdfModalOpen(true);
  };

  const openSingleLogPdfExport = (logId: string) => {
    if (!activeProject) return;
    setPdfLockedLogId(logId);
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

  return (
    <>
      <div className="no-print h-screen flex flex-col bg-m3-shell text-m3-on-surface overflow-hidden">
        {/* Seamless Borderless Material You Top Bar (NO icon to the left of Klippio) */}
        <header className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4 bg-m3-shell shrink-0 z-20">
          {/* Brand Wordmark + Contextual Breadcrumb */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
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
                  onClick={() => setActiveLogId(null)}
                  className={`truncate max-w-[200px] md:max-w-[280px] transition-colors cursor-pointer ${
                    activeLog
                      ? 'hover:text-m3-on-surface'
                      : 'font-bold text-m3-on-surface'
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

          {/* Right Actions: PWA Install + Settings */}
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

        {/* Floating Rounded Material You Sheet */}
        <div className="flex-1 flex min-h-0 overflow-hidden px-0 sm:px-3 lg:px-4 sm:pb-3 lg:pb-4">
          <main className="flex-1 min-w-0 h-full overflow-y-auto bg-m3-sheet rounded-t-[20px] sm:rounded-[20px]">
            {!activeProject ? (
              <ProjectsHome
                projects={projects}
                logs={logs}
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
                onBackToProject={() => setActiveLogId(null)}
                onUpdateLog={handleUpdateLog}
                onDeleteLog={handleDeleteLog}
                onOpenPdfExport={() => openSingleLogPdfExport(activeLog.id)}
              />
            ) : (
              <ProjectWorkspace
                project={activeProject}
                logs={activeProjectLogs}
                density={density}
                onBackToProjects={() => {
                  setActiveLogId(null);
                  setActiveProjectId(null);
                }}
                onUpdateProject={handleUpdateProject}
                onAddLogs={handleAddLogs}
                onCreateManualLog={handleCreateManualLog}
                onOpenLog={(logId) => setActiveLogId(logId)}
                onToggleFavorite={handleToggleFavorite}
                onOpenPdfExport={openProjectPdfExport}
              />
            )}
          </main>
        </div>
      </div>

      {/* Offline Status Toast */}
      <div className="no-print">
        <OfflineIndicator />
      </div>

      {/* Settings Dialog */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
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

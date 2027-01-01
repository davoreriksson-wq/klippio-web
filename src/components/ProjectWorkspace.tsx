import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileJson,
  FilePlus2,
  FileText,
  LayoutGrid,
  List,
  Plus,
  Printer,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  LOG_RATING_LABELS,
  buildTechSummary,
  createUid,
  type FilmLog,
  type KlippioProject,
  type LogRating,
  type ProjectGeneralTech,
  type ProjectRole,
} from '../types/klippio';
import type { DensityMode } from '../lib/theme';
import { parseMediaInfoFiles } from '../lib/mediaInfoParser';
import {
  CLIP_SORT_OPTIONS,
  countAdvancedFilters,
  createDefaultClipFilter,
  filterAndSortLogs,
  getEffectiveClipDate,
  hasAnyActiveFilter,
  type ClipFilterState,
  type ClipSortKey,
} from '../lib/logFilterSort';
import { ClipFilterBar } from './ClipFilterBar';

const ADD_LOGS_EXPANDED_KEY = 'klippio_add_logs_expanded_v1';
const FILTER_BAR_EXPANDED_KEY = 'klippio_filter_bar_expanded_v1';

function readStoredBool(key: string, fallback: boolean): boolean {
  try {
    const val = window.localStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

function writeStoredBool(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(key, value ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

interface ProjectWorkspaceProps {
  project: KlippioProject;
  logs: FilmLog[];
  density: DensityMode;
  viewMode: 'list' | 'detailed';
  onChangeViewMode: (mode: 'list' | 'detailed') => void;
  onBackToProjects: () => void;
  onUpdateProject: (updated: KlippioProject) => void;
  onAddLogs: (newLogs: FilmLog[]) => void;
  onCreateManualLog: () => void;
  onOpenLog: (logId: string) => void;
  onToggleFavorite: (logId: string) => void;
  onOpenPdfExport: (filter?: ClipFilterState, sortBy?: ClipSortKey) => void;
}

function getRatingBadgeClass(rating: LogRating): string {
  switch (rating) {
    case 'usable':
      return 'bg-m3-secondary-container text-m3-on-secondary-container';
    case 'maybe':
      return 'bg-m3-tertiary-container text-m3-on-tertiary-container';
    case 'not_usable':
      return 'bg-[#DC2626]/15 text-[#DC2626] dark:text-[#FCA5A5]';
    default:
      return 'bg-m3-surface-container-high text-m3-on-surface-variant';
  }
}

export function ProjectWorkspace({
  project,
  logs,
  density,
  viewMode,
  onChangeViewMode,
  onBackToProjects,
  onUpdateProject,
  onAddLogs,
  onCreateManualLog,
  onOpenLog,
  onToggleFavorite,
  onOpenPdfExport,
}: ProjectWorkspaceProps) {
  const [infoExpanded, setInfoExpanded] = useState(
    () =>
      !project.description &&
      project.roles.length === 0 &&
      !project.generalTech.camera &&
      !project.generalTech.pictureProfile &&
      logs.length === 0,
  );
  const [addLogsExpanded, setAddLogsExpanded] = useState(() =>
    logs.length === 0 ? true : readStoredBool(ADD_LOGS_EXPANDED_KEY, true),
  );
  const [filterBarExpanded, setFilterBarExpanded] = useState(() =>
    readStoredBool(FILTER_BAR_EXPANDED_KEY, true),
  );
  const [filter, setFilter] = useState<ClipFilterState>(() => createDefaultClipFilter());
  const [sortBy, setSortBy] = useState<ClipSortKey>('filename_asc');
  const [draggingOver, setDraggingOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const toggleAddLogsExpanded = () => {
    setAddLogsExpanded((prev) => {
      const next = !prev;
      writeStoredBool(ADD_LOGS_EXPANDED_KEY, next);
      return next;
    });
  };

  const toggleFilterBarExpanded = () => {
    setFilterBarExpanded((prev) => {
      const next = !prev;
      writeStoredBool(FILTER_BAR_EXPANDED_KEY, next);
      return next;
    });
  };

  const updateProjectFields = (patch: Partial<KlippioProject>) => {
    onUpdateProject({
      ...project,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const updateGeneralTech = <K extends keyof ProjectGeneralTech>(
    key: K,
    value: ProjectGeneralTech[K],
  ) => {
    updateProjectFields({
      generalTech: {
        ...project.generalTech,
        [key]: value,
      },
    });
  };

  const handleAddRole = () => {
    const nextRole: ProjectRole = { id: createUid('role'), role: '', name: '' };
    updateProjectFields({ roles: [...project.roles, nextRole] });
  };

  const handleUpdateRole = (roleId: string, field: 'role' | 'name', value: string) => {
    updateProjectFields({
      roles: project.roles.map((r) => (r.id === roleId ? { ...r, [field]: value } : r)),
    });
  };

  const handleRemoveRole = (roleId: string) => {
    updateProjectFields({
      roles: project.roles.filter((r) => r.id !== roleId),
    });
  };

  const handleImportFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setImporting(true);
    setImportNotice(null);
    try {
      const { logs: parsedLogs, errors } = await parseMediaInfoFiles(files, project.id);
      if (parsedLogs.length > 0) {
        onAddLogs(parsedLogs);
      }
      if (parsedLogs.length > 0 && errors.length === 0) {
        setImportNotice({
          type: 'success',
          text: `Imported ${parsedLogs.length} ${
            parsedLogs.length === 1 ? 'film log' : 'film logs'
          } from MediaInfo JSON.`,
        });
      } else if (parsedLogs.length > 0 && errors.length > 0) {
        setImportNotice({
          type: 'error',
          text: `Imported ${parsedLogs.length} logs, skipped ${errors.length}: ${errors[0]}`,
        });
      } else if (errors.length > 0) {
        setImportNotice({
          type: 'error',
          text: errors[0],
        });
      }
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingOver(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length > 0) {
      void handleImportFiles(dropped);
    }
  };

  const filteredLogs = useMemo(
    () => filterAndSortLogs(logs, filter, sortBy),
    [logs, filter, sortBy],
  );

  const anyFilterActive = hasAnyActiveFilter(filter);
  const activeFilterSummaryCount =
    (filter.query.trim() ? 1 : 0) +
    (filter.ratings.length > 0 ? 1 : 0) +
    (filter.favoritesOnly ? 1 : 0) +
    countAdvancedFilters(filter);
  const activeSortLabel =
    CLIP_SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? 'Filename A–Ö';

  const filledRoles = project.roles.filter((r) => r.role.trim() || r.name.trim());
  const collapsedSummaryParts = [
    project.generalTech.camera,
    project.generalTech.pictureProfile,
    project.generalTech.projectSettings,
    filledRoles.length > 0
      ? `${filledRoles.length} ${filledRoles.length === 1 ? 'crew member' : 'crew members'}`
      : '',
  ].filter(Boolean);

  const inputClass =
    'w-full min-w-0 px-3.5 py-2 text-xs sm:text-sm rounded-2xl bg-m3-sheet text-m3-on-surface placeholder:text-m3-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-shadow';
  const labelClass = 'block text-[11px] font-medium text-m3-on-surface-variant mb-1';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 space-y-6">
      {/* Top Contextual Project Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBackToProjects}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 -ml-3 mb-1.5 rounded-full text-xs font-bold text-m3-on-surface-variant hover:text-m3-on-surface hover:bg-m3-surface-container transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Projects</span>
          </button>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-editorial text-2xl sm:text-3xl text-m3-on-surface tracking-tight truncate">
              {project.name}
            </h1>
            {project.year && (
              <span className="text-sm font-mono tabular-nums text-m3-on-surface-variant">
                {project.year}
              </span>
            )}
            <span className="text-xs font-mono tabular-nums text-m3-on-surface-variant">
              {logs.length} {logs.length === 1 ? 'film log' : 'film logs'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenPdfExport(filter, sortBy)}
            className="min-h-[40px] px-4 py-2 rounded-full bg-m3-tertiary-container text-m3-on-tertiary-container text-xs font-bold inline-flex items-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Collapsible Project Base Info Section */}
      <section className="rounded-3xl bg-m3-surface-container overflow-hidden">
        <button
          type="button"
          onClick={() => setInfoExpanded((prev) => !prev)}
          aria-expanded={infoExpanded}
          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-m3-surface-container-high transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-m3-on-surface">Project info &amp; setup</h2>
              <span className="text-[11px] text-m3-on-surface-variant">
                {infoExpanded ? 'Hide' : 'Edit'}
              </span>
            </div>
            {!infoExpanded && (
              <p className="text-xs text-m3-on-surface-variant truncate mt-0.5">
                {collapsedSummaryParts.length > 0
                  ? collapsedSummaryParts.join(' · ')
                  : project.description || 'Add project description, crew roles, and camera profile'}
              </p>
            )}
          </div>
          <span className="w-8 h-8 rounded-full bg-m3-surface-container-high text-m3-on-surface-variant flex items-center justify-center shrink-0">
            {infoExpanded ? (
              <ChevronUp className="w-4 h-4" strokeWidth={2} />
            ) : (
              <ChevronDown className="w-4 h-4" strokeWidth={2} />
            )}
          </span>
        </button>

        {infoExpanded && (
          <div className="px-5 sm:px-6 pb-6 pt-2 space-y-6">
            {/* Project Name, Year & Description */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5">
                <label htmlFor="proj-name-edit" className={labelClass}>
                  Project name
                </label>
                <input
                  id="proj-name-edit"
                  type="text"
                  maxLength={120}
                  value={project.name}
                  onChange={(e) => updateProjectFields({ name: e.target.value })}
                  placeholder="Project title"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="proj-year-edit" className={labelClass}>
                  Year
                </label>
                <input
                  id="proj-year-edit"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={project.year}
                  onChange={(e) =>
                    updateProjectFields({ year: e.target.value.replace(/\D/g, '').slice(0, 4) })
                  }
                  placeholder={String(new Date().getFullYear())}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div className="md:col-span-5">
                <label htmlFor="proj-desc-edit" className={labelClass}>
                  Description
                </label>
                <input
                  id="proj-desc-edit"
                  type="text"
                  maxLength={500}
                  value={project.description}
                  onChange={(e) => updateProjectFields({ description: e.target.value })}
                  placeholder="Production overview, shoot location, or client notes..."
                  className={inputClass}
                />
              </div>
            </div>

            {/* Roles / Team */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-m3-on-surface">
                  <Users className="w-4 h-4 text-m3-secondary" strokeWidth={2} />
                  <span>Roles / Team</span>
                </div>
                <button
                  type="button"
                  onClick={handleAddRole}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-m3-surface-container-high hover:bg-m3-surface-container-highest text-xs font-bold text-m3-on-surface transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Add role</span>
                </button>
              </div>

              {project.roles.length === 0 ? (
                <p className="text-xs text-m3-on-surface-variant">
                  No roles added yet. Add Director, Cinematographer, Sound, or any custom crew role.
                </p>
              ) : (
                <div className="space-y-2">
                  {project.roles.map((r) => (
                    <div
                      key={r.id}
                      className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={r.role}
                        onChange={(e) => handleUpdateRole(r.id, 'role', e.target.value)}
                        placeholder="Role (e.g. Cinematographer, Sound, Director)"
                        aria-label="Role title"
                        className={inputClass}
                      />
                      <input
                        type="text"
                        value={r.name}
                        onChange={(e) => handleUpdateRole(r.id, 'name', e.target.value)}
                        placeholder="Name"
                        aria-label="Person name"
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveRole(r.id)}
                        aria-label="Remove role"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-m3-surface-container-high transition-colors justify-self-end cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={2} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* General Technical Details */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-m3-on-surface">
                <Camera className="w-4 h-4 text-m3-primary" strokeWidth={2} />
                <span>General technical details</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="proj-camera" className={labelClass}>
                    Camera
                  </label>
                  <input
                    id="proj-camera"
                    type="text"
                    value={project.generalTech.camera}
                    onChange={(e) => updateGeneralTech('camera', e.target.value)}
                    placeholder="e.g. Sony FX3 / FX6"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="proj-lens" className={labelClass}>
                    Lenses
                  </label>
                  <input
                    id="proj-lens"
                    type="text"
                    value={project.generalTech.lens}
                    onChange={(e) => updateGeneralTech('lens', e.target.value)}
                    placeholder="e.g. 24-70mm f/2.8 GM II"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="proj-profile" className={labelClass}>
                    Picture profile / Color
                  </label>
                  <input
                    id="proj-profile"
                    type="text"
                    value={project.generalTech.pictureProfile}
                    onChange={(e) => updateGeneralTech('pictureProfile', e.target.value)}
                    placeholder="e.g. S-Log3 · S-Gamut3.Cine"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="proj-settings" className={labelClass}>
                    Project settings
                  </label>
                  <input
                    id="proj-settings"
                    type="text"
                    value={project.generalTech.projectSettings}
                    onChange={(e) => updateGeneralTech('projectSettings', e.target.value)}
                    placeholder="e.g. 4K UHD · 25 fps · 10-bit 4:2:2"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="proj-audio" className={labelClass}>
                    Audio setup
                  </label>
                  <input
                    id="proj-audio"
                    type="text"
                    value={project.generalTech.audioSetup}
                    onChange={(e) => updateGeneralTech('audioSetup', e.target.value)}
                    placeholder="e.g. 48 kHz 24-bit · Boom + Lav"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="proj-tech-notes" className={labelClass}>
                    Technical notes
                  </label>
                  <input
                    id="proj-tech-notes"
                    type="text"
                    value={project.generalTech.notes}
                    onChange={(e) => updateGeneralTech('notes', e.target.value)}
                    placeholder="LUT, timecode sync, storage..."
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <p className="text-[11px] text-m3-on-surface-variant/85 pt-1">
              AI kan göra misstag. Granska viktig information och ange inga känsliga
              personuppgifter.
            </p>
          </div>
        )}
      </section>

      {/* Collapsible Add Film Logs Strip: MediaInfo JSON Import (Click + Drag-and-Drop) or Manual */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDraggingOver(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDraggingOver(false);
        }}
        onDrop={handleDrop}
        className={`rounded-3xl overflow-hidden transition-colors ${
          draggingOver
            ? 'bg-m3-primary-container/60 ring-2 ring-m3-primary'
            : 'bg-m3-surface-container-low'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => void handleImportFiles(e.target.files)}
        />

        <button
          type="button"
          onClick={toggleAddLogsExpanded}
          aria-expanded={addLogsExpanded}
          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-m3-surface-container transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-m3-on-surface">
                {draggingOver ? 'Drop MediaInfo JSON files to import' : 'Add film logs'}
              </h2>
              <span className="text-[11px] text-m3-on-surface-variant">
                {addLogsExpanded ? 'Hide' : 'Show'}
              </span>
            </div>
            {!addLogsExpanded && (
              <p className="text-xs text-m3-on-surface-variant truncate mt-0.5">
                {draggingOver
                  ? 'Release to import your MediaInfo JSON files'
                  : 'Import MediaInfo .json (click or drag & drop) or create manually'}
              </p>
            )}
          </div>
          <span className="w-8 h-8 rounded-full bg-m3-surface-container-high text-m3-on-surface-variant flex items-center justify-center shrink-0">
            {addLogsExpanded ? (
              <ChevronUp className="w-4 h-4" strokeWidth={2} />
            ) : (
              <ChevronDown className="w-4 h-4" strokeWidth={2} />
            )}
          </span>
        </button>

        {addLogsExpanded && (
          <div className="px-5 sm:px-6 pb-5 pt-1 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-m3-secondary-container text-m3-on-secondary-container flex items-center justify-center shrink-0">
                {draggingOver ? (
                  <Upload className="w-5 h-5" strokeWidth={2} />
                ) : (
                  <FileJson className="w-5 h-5" strokeWidth={2} />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-m3-on-surface-variant leading-relaxed">
                  Select or drag &amp; drop one or more MediaInfo{' '}
                  <span className="font-mono">.json</span> files, or create a manual log from
                  scratch.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={importing}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] px-4 py-2 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <FileJson className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span>{importing ? 'Importing...' : 'Import MediaInfo (JSON)'}</span>
              </button>

              <button
                type="button"
                onClick={onCreateManualLog}
                className="min-h-[42px] px-4 py-2 rounded-full bg-m3-surface-container-high hover:bg-m3-surface-container-highest text-m3-on-surface text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4 text-m3-secondary shrink-0" strokeWidth={2} />
                <span>Create manually</span>
              </button>
            </div>
          </div>
        )}

        {importNotice && (
          <div className="px-5 sm:px-6 pb-4">
            <div
              role={importNotice.type === 'error' ? 'alert' : 'status'}
              className={`px-4 py-2.5 rounded-2xl text-xs flex items-center justify-between gap-3 ${
                importNotice.type === 'error'
                  ? 'bg-[#DC2626]/15 text-[#DC2626] dark:text-[#FCA5A5]'
                  : 'bg-m3-secondary-container/75 text-m3-on-secondary-container'
              }`}
            >
              <span>{importNotice.text}</span>
              <button
                type="button"
                onClick={() => setImportNotice(null)}
                aria-label="Dismiss notice"
                className="p-1 rounded-full hover:bg-black/10 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Film Logs List Section */}
      <section className="space-y-4">
        {logs.length > 0 && (
          <div className="rounded-3xl bg-m3-surface-container-low overflow-hidden">
            {/* Collapsible Search, Filter & Sort Header */}
            <button
              type="button"
              onClick={toggleFilterBarExpanded}
              aria-expanded={filterBarExpanded}
              className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-m3-surface-container transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-m3-on-surface">
                    Search, filter &amp; sort
                  </h2>
                  {activeFilterSummaryCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-m3-primary text-m3-on-primary text-[10px] font-bold leading-none tabular-nums">
                      {activeFilterSummaryCount} active
                    </span>
                  )}
                  <span className="text-[11px] text-m3-on-surface-variant">
                    {filterBarExpanded ? 'Hide' : 'Show'}
                  </span>
                </div>
                {!filterBarExpanded && (
                  <p className="text-xs text-m3-on-surface-variant truncate mt-0.5">
                    Sort: {activeSortLabel}
                    {filter.query.trim() ? ` · "${filter.query.trim()}"` : ''}
                  </p>
                )}
              </div>
              <span className="w-8 h-8 rounded-full bg-m3-surface-container-high text-m3-on-surface-variant flex items-center justify-center shrink-0">
                {filterBarExpanded ? (
                  <ChevronUp className="w-4 h-4" strokeWidth={2} />
                ) : (
                  <ChevronDown className="w-4 h-4" strokeWidth={2} />
                )}
              </span>
            </button>

            {filterBarExpanded && (
              <div className="px-4 sm:px-6 pb-5 pt-1">
                <ClipFilterBar
                  logs={logs}
                  filter={filter}
                  onChangeFilter={setFilter}
                  sortBy={sortBy}
                  onChangeSortBy={setSortBy}
                />
              </div>
            )}
          </div>
        )}

        {/* Standalone Clip Count + List / Detailed View Toggle */}
        {logs.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-mono tabular-nums text-m3-on-surface-variant">
                {anyFilterActive
                  ? `${filteredLogs.length} of ${logs.length} clips shown`
                  : `${logs.length} ${logs.length === 1 ? 'clip' : 'clips'}`}
              </span>
              {!filterBarExpanded && anyFilterActive && (
                <button
                  type="button"
                  onClick={() => setFilter(createDefaultClipFilter())}
                  className="px-2.5 py-1 text-xs font-bold rounded-full text-m3-primary hover:bg-m3-surface-container inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={2} />
                  <span>Reset filters</span>
                </button>
              )}
            </div>

            <div
              className="inline-flex items-center p-1 rounded-full bg-m3-surface-container"
              role="group"
              aria-label="Clips view mode"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'list'}
                onClick={() => onChangeViewMode('list')}
                className={`min-h-[30px] px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                    : 'text-m3-on-surface-variant hover:text-m3-on-surface'
                }`}
              >
                <List className="w-3.5 h-3.5" strokeWidth={2} />
                <span>List</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'detailed'}
                onClick={() => onChangeViewMode('detailed')}
                className={`min-h-[30px] px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'detailed'
                    ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                    : 'text-m3-on-surface-variant hover:text-m3-on-surface'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Detailed</span>
              </button>
            </div>
          </div>
        )}

        {/* Film Logs: List or Detailed */}
        {logs.length === 0 ? (
          <div className="py-14 text-center px-4">
            <h3 className="font-editorial text-lg text-m3-on-surface">No film logs yet</h3>
            <p className="text-xs sm:text-sm text-m3-on-surface-variant mt-1.5 max-w-md mx-auto">
              Import one or more MediaInfo JSON files above, or create a manual log to start
              documenting your footage.
            </p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-12 text-center px-4">
            <h3 className="font-editorial text-lg text-m3-on-surface">No matching film logs</h3>
            <button
              type="button"
              onClick={() => setFilter(createDefaultClipFilter())}
              className="mt-3 px-4 py-2 text-xs font-bold rounded-full bg-m3-surface-container text-m3-on-surface hover:bg-m3-surface-container-high cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-1.5">
            {filteredLogs.map((log) => {
              const techParts = buildTechSummary(log.tech);
              const displayTitle = log.title.trim() || log.filename.trim() || 'Untitled film log';
              const showFilenameSeparately =
                log.filename.trim() && log.filename.trim() !== displayTitle;
              const effectiveDate = getEffectiveClipDate(log);

              return (
                <div
                  key={log.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenLog(log.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenLog(log.id);
                    }
                  }}
                  className={`group w-full px-3.5 sm:px-4 rounded-2xl bg-m3-surface-container-low hover:bg-m3-surface-container transition-colors flex items-center gap-3 text-left cursor-pointer ${
                    density === 'compact' ? 'py-2.5' : 'py-3.5'
                  }`}
                >
                  {/* Favorite star */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(log.id);
                    }}
                    aria-label={log.favorite ? 'Remove favorite' : 'Mark as favorite'}
                    className={`p-1.5 -ml-1 rounded-full transition-colors shrink-0 cursor-pointer ${
                      log.favorite
                        ? 'text-m3-tertiary'
                        : 'text-m3-on-surface-variant/35 group-hover:text-m3-on-surface-variant hover:text-m3-tertiary'
                    }`}
                  >
                    <Star
                      className={`w-4 h-4 ${log.favorite ? 'fill-current' : ''}`}
                      strokeWidth={2}
                    />
                  </button>

                  {/* Main Row Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h3 className="text-sm text-m3-on-surface truncate max-w-full">
                        {displayTitle}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 ${getRatingBadgeClass(
                          log.rating,
                        )}`}
                      >
                        {LOG_RATING_LABELS[log.rating]}
                      </span>
                    </div>

                    {(effectiveDate || log.people.length > 0) && (
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-m3-on-surface-variant">
                        {effectiveDate && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-m3-on-surface/90">
                            <Calendar className="w-3 h-3 text-m3-primary shrink-0" strokeWidth={2} />
                            <span>{effectiveDate}</span>
                          </span>
                        )}
                        {log.people.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-m3-on-surface/90 min-w-0">
                            <Users className="w-3 h-3 text-m3-secondary shrink-0" strokeWidth={2} />
                            <span className="truncate">{log.people.join(', ')}</span>
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-m3-on-surface-variant">
                      {showFilenameSeparately && (
                        <span className="font-mono text-m3-on-surface/85 truncate max-w-[260px]">
                          {log.filename}
                        </span>
                      )}
                      {techParts.map((part, idx) => (
                        <React.Fragment key={`${log.id}-t-${idx}`}>
                          {(showFilenameSeparately || idx > 0) && (
                            <span aria-hidden="true" className="opacity-45">
                              ·
                            </span>
                          )}
                          <span className="font-mono tabular-nums">{part}</span>
                        </React.Fragment>
                      ))}
                      {!showFilenameSeparately && techParts.length === 0 && (
                        <span className="opacity-70">No technical specs added yet</span>
                      )}
                    </div>

                    {log.notes.trim() && (
                      <p className="mt-1.5 text-xs text-m3-on-surface-variant/90 line-clamp-1 flex items-center gap-1.5">
                        <FileText className="w-3 h-3 text-m3-secondary shrink-0" strokeWidth={2} />
                        <span className="truncate">{log.notes.trim()}</span>
                      </p>
                    )}
                  </div>

                  {/* Right chevron */}
                  <ChevronRight
                    className="w-4 h-4 text-m3-on-surface-variant/50 group-hover:text-m3-primary group-hover:translate-x-0.5 transition-all shrink-0"
                    strokeWidth={2}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          /* Detailed Card Grid View */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredLogs.map((log) => {
              const displayTitle = log.title.trim() || log.filename.trim() || 'Untitled film log';
              const showFilenameSeparately =
                log.filename.trim() && log.filename.trim() !== displayTitle;

              const detailSpecs = [
                { label: 'Resolution', value: log.tech.resolution },
                { label: 'FPS', value: log.tech.fps },
                { label: 'Codec', value: log.tech.videoCodec },
                { label: 'Duration', value: log.tech.duration },
                { label: 'Color', value: [log.tech.bitDepth, log.tech.colorProfile].filter(Boolean).join(' · ') },
                { label: 'Audio', value: [log.tech.audioChannels, log.tech.sampleRate, log.tech.audioCodec].filter(Boolean).join(' · ') },
                { label: 'Bitrate', value: log.tech.videoBitrate || log.tech.overallBitrate },
                { label: 'Size', value: log.tech.fileSize },
              ].filter((s) => s.value.trim().length > 0);

              return (
                <div
                  key={log.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenLog(log.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenLog(log.id);
                    }
                  }}
                  className="group p-5 rounded-3xl bg-m3-surface-container-low hover:bg-m3-surface-container transition-colors flex flex-col justify-between gap-4 text-left cursor-pointer"
                >
                  <div className="space-y-3">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(log.id);
                          }}
                          aria-label={log.favorite ? 'Remove favorite' : 'Mark as favorite'}
                          className={`p-1 -ml-1 mt-0.5 rounded-full transition-colors shrink-0 cursor-pointer ${
                            log.favorite
                              ? 'text-m3-tertiary'
                              : 'text-m3-on-surface-variant/35 group-hover:text-m3-on-surface-variant hover:text-m3-tertiary'
                          }`}
                        >
                          <Star
                            className={`w-4 h-4 ${log.favorite ? 'fill-current' : ''}`}
                            strokeWidth={2}
                          />
                        </button>
                        <div className="min-w-0">
                          <h3 className="font-headline text-base text-m3-on-surface group-hover:text-m3-primary transition-colors line-clamp-1">
                            {displayTitle}
                          </h3>
                          {showFilenameSeparately && (
                            <p className="text-[11px] font-mono text-m3-on-surface-variant truncate mt-0.5">
                              {log.filename}
                            </p>
                          )}
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 ${getRatingBadgeClass(
                          log.rating,
                        )}`}
                      >
                        {LOG_RATING_LABELS[log.rating]}
                      </span>
                    </div>

                    {/* Date & People Chips */}
                    {(getEffectiveClipDate(log) || log.people.length > 0) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {getEffectiveClipDate(log) && (
                          <span className="px-2.5 py-1 rounded-full bg-m3-surface-container text-[11px] font-mono tabular-nums text-m3-on-surface inline-flex items-center gap-1.5">
                            <Calendar className="w-3 h-3 text-m3-primary shrink-0" strokeWidth={2} />
                            <span>{getEffectiveClipDate(log)}</span>
                          </span>
                        )}
                        {log.people.map((person) => (
                          <span
                            key={person}
                            className="px-2.5 py-1 rounded-full bg-m3-secondary-container/75 text-m3-on-secondary-container text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <Users className="w-3 h-3 shrink-0" strokeWidth={2} />
                            <span>{person}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Prominent Notes Preview */}
                    {log.notes.trim() && (
                      <div className="p-3 rounded-2xl bg-m3-surface-container/70 text-xs text-m3-on-surface leading-relaxed whitespace-pre-wrap line-clamp-4">
                        {log.notes.trim()}
                      </div>
                    )}

                    {/* Technical Specs Grid */}
                    {detailSpecs.length > 0 ? (
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1 text-xs">
                        {detailSpecs.slice(0, 6).map((spec) => (
                          <div key={spec.label} className="min-w-0">
                            <dt className="text-[10px] text-m3-on-surface-variant">{spec.label}</dt>
                            <dd className="font-mono text-m3-on-surface truncate mt-0.5">
                              {spec.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="text-xs text-m3-on-surface-variant/65">
                        No technical specs added yet
                      </p>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-m3-outline-variant/40 text-[11px] text-m3-on-surface-variant">
                    <span>{log.source === 'mediainfo' ? 'MediaInfo JSON' : 'Manual log'}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-m3-primary">
                      <span>Open details</span>
                      <ChevronRight
                        className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
                        strokeWidth={2}
                      />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

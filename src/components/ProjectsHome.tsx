import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronRight,
  Film,
  Folder,
  FolderPlus,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatShortDate, type FilmLog, type KlippioProject } from '../types/klippio';

export type ProjectsViewMode = 'list' | 'detailed';

interface ProjectsHomeProps {
  projects: KlippioProject[];
  logs: FilmLog[];
  viewMode: ProjectsViewMode;
  onChangeViewMode: (mode: ProjectsViewMode) => void;
  onOpenProject: (projectId: string) => void;
  onCreateProject: (name: string, description: string, year: string) => void;
  onDeleteProject: (projectId: string) => void;
}

export function ProjectsHome({
  projects,
  logs,
  viewMode,
  onChangeViewMode,
  onOpenProject,
  onCreateProject,
  onDeleteProject,
}: ProjectsHomeProps) {
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newYear, setNewYear] = useState(() => String(new Date().getFullYear()));
  const [newDesc, setNewDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!createOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCreateOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createOpen]);

  const openCreateModal = () => {
    setNewName('');
    setNewYear(String(new Date().getFullYear()));
    setNewDesc('');
    setCreateOpen(true);
  };

  const filteredProjects = projects.filter((proj) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      proj.name,
      proj.year,
      proj.description,
      proj.generalTech.camera,
      proj.generalTech.pictureProfile,
      ...proj.roles.flatMap((r) => [r.role, r.name]),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateProject(newName.trim(), newDesc.trim(), newYear.trim());
    setNewName('');
    setNewYear(String(new Date().getFullYear()));
    setNewDesc('');
    setCreateOpen(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24">
      {/* Header Row (Scriptio-inspired open canvas header) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs text-m3-on-surface-variant mb-1">
            {projects.length} {projects.length === 1 ? 'project' : 'projects'} · {logs.length}{' '}
            {logs.length === 1 ? 'film log' : 'film logs'}
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl text-m3-on-surface tracking-tight">
            Projects
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* View Mode Toggle: List vs Detailed */}
          <div
            className="inline-flex items-center p-1 rounded-full bg-m3-surface-container"
            role="group"
            aria-label="Projects view mode"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              onClick={() => onChangeViewMode('list')}
              className={`min-h-[34px] px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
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
              className={`min-h-[34px] px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'detailed'
                  ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                  : 'text-m3-on-surface-variant hover:text-m3-on-surface'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Detailed</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[42px] px-5 py-2.5 rounded-full bg-m3-primary text-m3-on-primary text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>New project</span>
          </button>
        </div>
      </div>

      {/* Search bar when projects exist */}
      {projects.length > 0 && (
        <div className="relative mb-6">
          <Search
            className="w-4 h-4 text-m3-on-surface-variant absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={2}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects, camera, or crew..."
            aria-label="Search projects"
            className="w-full h-12 pl-11 pr-10 text-sm rounded-full bg-m3-surface-container text-m3-on-surface placeholder:text-m3-on-surface-variant/75 focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-m3-on-surface-variant hover:bg-m3-surface-container-high cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>
          )}
        </div>
      )}

      {/* Projects Content */}
      {projects.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-2">
          <button
            type="button"
            onClick={openCreateModal}
            className="group min-h-[190px] p-6 rounded-3xl border-2 border-dashed border-m3-outline-variant hover:border-m3-primary bg-m3-surface-container-low/50 hover:bg-m3-surface-container-low transition-colors flex flex-col items-center justify-center gap-3 text-center cursor-pointer"
          >
            <span className="w-12 h-12 rounded-2xl bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center group-hover:scale-105 transition-transform">
              <Plus className="w-6 h-6" strokeWidth={2.2} />
            </span>
            <div>
              <div className="font-headline text-sm text-m3-on-surface">New project</div>
              <p className="text-xs text-m3-on-surface-variant mt-1 max-w-[220px]">
                Create your first project folder for crew info and MediaInfo film logs.
              </p>
            </div>
          </button>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="my-14 text-center px-4">
          <h2 className="font-editorial text-lg text-m3-on-surface">No matching projects</h2>
          <p className="text-sm text-m3-on-surface-variant mt-1.5">
            Try a different search term.
          </p>
        </div>
      ) : viewMode === 'list' ? (
        /* Compact List View */
        <div className="space-y-1.5">
          {filteredProjects.map((proj) => {
            const projLogs = logs.filter((l) => l.projectId === proj.id);
            const usableCount = projLogs.filter((l) => l.rating === 'usable').length;
            const filledRoles = proj.roles.filter((r) => r.role.trim() || r.name.trim()).length;
            const isDeleting = confirmDeleteId === proj.id;

            return (
              <div
                key={proj.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenProject(proj.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenProject(proj.id);
                  }
                }}
                className="group w-full px-4 py-3 rounded-2xl bg-m3-surface-container-low hover:bg-m3-surface-container transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center shrink-0">
                    <Folder className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <h2 className="font-editorial text-sm sm:text-base text-m3-on-surface group-hover:text-m3-primary transition-colors truncate">
                        {proj.name}
                      </h2>
                      {proj.year && (
                        <span className="text-xs font-mono tabular-nums text-m3-on-surface-variant shrink-0">
                          {proj.year}
                        </span>
                      )}
                      {proj.generalTech.camera && (
                        <span className="hidden md:inline text-xs text-m3-on-surface-variant truncate max-w-[180px]">
                          {proj.generalTech.camera}
                        </span>
                      )}
                    </div>
                    {proj.description && (
                      <p className="text-xs text-m3-on-surface-variant truncate mt-0.5">
                        {proj.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="hidden sm:flex items-center gap-3 text-xs text-m3-on-surface-variant">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-m3-on-surface">
                      <Film className="w-3.5 h-3.5 text-m3-primary" strokeWidth={2} />
                      <span>{projLogs.length}</span>
                    </span>
                    {usableCount > 0 && (
                      <span className="font-mono tabular-nums text-m3-secondary font-medium">
                        {usableCount} usable
                      </span>
                    )}
                    {filledRoles > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Users className="w-3.5 h-3.5 opacity-75" strokeWidth={2} />
                        <span>{filledRoles}</span>
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-m3-on-surface-variant/75 w-[84px] text-right">
                      {formatShortDate(proj.updatedAt)}
                    </span>
                  </div>

                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isDeleting ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-m3-surface-container-highest text-m3-on-surface cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProject(proj.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 text-[11px] font-bold rounded-full bg-[#DC2626] text-white cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        aria-label={`Delete project ${proj.name}`}
                        title="Delete project"
                        className="p-1.5 rounded-full text-m3-on-surface-variant/65 hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-m3-surface-container-highest transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                      </button>
                    )}
                  </div>

                  <ChevronRight
                    className="w-4 h-4 text-m3-on-surface-variant/55 group-hover:text-m3-primary group-hover:translate-x-0.5 transition-all shrink-0"
                    strokeWidth={2}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Detailed Scriptio-Style Card Grid with "+" Tile */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Scriptio-style "+" New Project Card */}
          {!search.trim() && (
            <button
              type="button"
              onClick={openCreateModal}
              className="group min-h-[190px] p-5 rounded-3xl border-2 border-dashed border-m3-outline-variant hover:border-m3-primary bg-m3-surface-container-low/40 hover:bg-m3-surface-container-low transition-colors flex flex-col items-center justify-center gap-2.5 text-center cursor-pointer"
            >
              <span className="w-11 h-11 rounded-2xl bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center group-hover:scale-105 transition-transform">
                <Plus className="w-5 h-5" strokeWidth={2.2} />
              </span>
              <span className="font-headline text-sm text-m3-on-surface group-hover:text-m3-primary transition-colors">
                New project
              </span>
            </button>
          )}

          {filteredProjects.map((proj) => {
            const projLogs = logs.filter((l) => l.projectId === proj.id);
            const usableCount = projLogs.filter((l) => l.rating === 'usable').length;
            const filledRoles = proj.roles.filter((r) => r.role.trim() || r.name.trim());
            const isDeleting = confirmDeleteId === proj.id;

            return (
              <div
                key={proj.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenProject(proj.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenProject(proj.id);
                  }
                }}
                className="group min-h-[190px] p-5 rounded-3xl bg-m3-surface-container-low hover:bg-m3-surface-container transition-colors flex flex-col justify-between gap-4 text-left cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center shrink-0">
                        <Folder className="w-5 h-5" strokeWidth={2} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <h2 className="font-editorial text-base sm:text-lg text-m3-on-surface group-hover:text-m3-primary transition-colors line-clamp-1">
                            {proj.name}
                          </h2>
                          {proj.year && (
                            <span className="text-xs font-mono tabular-nums text-m3-on-surface-variant shrink-0">
                              {proj.year}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-m3-on-surface-variant/75">
                          {formatShortDate(proj.updatedAt)}
                        </span>
                      </div>
                    </div>

                    <ChevronRight
                      className="w-4 h-4 text-m3-on-surface-variant/55 group-hover:text-m3-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
                      strokeWidth={2}
                    />
                  </div>

                  {proj.description ? (
                    <p className="text-xs text-m3-on-surface-variant line-clamp-2 leading-relaxed">
                      {proj.description}
                    </p>
                  ) : (
                    <p className="text-xs text-m3-on-surface-variant/55">
                      No description added yet
                    </p>
                  )}

                  {(proj.generalTech.camera ||
                    proj.generalTech.pictureProfile ||
                    filledRoles.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {proj.generalTech.camera && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-m3-surface-container-high text-[11px] text-m3-on-surface truncate max-w-full">
                          <Camera className="w-3 h-3 text-m3-primary shrink-0" strokeWidth={2} />
                          <span className="truncate">{proj.generalTech.camera}</span>
                        </span>
                      )}
                      {proj.generalTech.pictureProfile && (
                        <span className="px-2.5 py-1 rounded-full bg-m3-surface-container-high text-[11px] text-m3-on-surface-variant truncate max-w-[160px]">
                          {proj.generalTech.pictureProfile}
                        </span>
                      )}
                      {filledRoles.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-m3-surface-container-high text-[11px] text-m3-on-surface-variant">
                          <Users className="w-3 h-3 shrink-0" strokeWidth={2} />
                          <span>{filledRoles.length} crew</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-m3-outline-variant/40">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-m3-on-surface-variant">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-m3-on-surface">
                      <Film className="w-3.5 h-3.5 text-m3-primary" strokeWidth={2} />
                      <span>
                        {projLogs.length} {projLogs.length === 1 ? 'clip' : 'clips'}
                      </span>
                    </span>
                    {usableCount > 0 && (
                      <span className="font-mono tabular-nums text-m3-secondary font-medium">
                        {usableCount} usable
                      </span>
                    )}
                  </div>

                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isDeleting ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-m3-surface-container-highest text-m3-on-surface cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProject(proj.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 text-[11px] font-bold rounded-full bg-[#DC2626] text-white cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        aria-label={`Delete project ${proj.name}`}
                        title="Delete project"
                        className="p-1.5 rounded-full text-m3-on-surface-variant/65 hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-m3-surface-container-highest transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create New Project Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-project-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div className="w-full max-w-md bg-m3-sheet rounded-[28px] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 pt-6 pb-3">
              <h2 id="create-project-title" className="font-headline text-xl text-m3-on-surface">
                New project
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full flex items-center justify-center bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="px-6 pb-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-3">
                <div>
                  <label
                    htmlFor="new-project-name"
                    className="block text-xs font-medium text-m3-on-surface-variant mb-1.5"
                  >
                    Project name *
                  </label>
                  <input
                    id="new-project-name"
                    type="text"
                    required
                    autoFocus
                    maxLength={120}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Nordic Winter Documentary"
                    className="w-full px-3.5 py-2.5 text-sm rounded-2xl bg-m3-surface-container text-m3-on-surface placeholder:text-m3-on-surface-variant/65 focus:outline-none focus:ring-2 focus:ring-m3-primary/35"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-project-year"
                    className="block text-xs font-medium text-m3-on-surface-variant mb-1.5"
                  >
                    Year
                  </label>
                  <input
                    id="new-project-year"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={String(new Date().getFullYear())}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-2xl bg-m3-surface-container text-m3-on-surface placeholder:text-m3-on-surface-variant/65 focus:outline-none focus:ring-2 focus:ring-m3-primary/35"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-project-desc"
                  className="block text-xs font-medium text-m3-on-surface-variant mb-1.5"
                >
                  Description
                </label>
                <textarea
                  id="new-project-desc"
                  rows={3}
                  maxLength={500}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Short summary of the shoot, delivery notes, or location..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-2xl bg-m3-surface-container text-m3-on-surface placeholder:text-m3-on-surface-variant/65 focus:outline-none focus:ring-2 focus:ring-m3-primary/35 resize-none"
                />
                <p className="text-[11px] text-m3-on-surface-variant/85 mt-1.5 leading-snug">
                  AI kan göra misstag. Granska viktig information och ange inga känsliga
                  personuppgifter.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="min-h-[40px] px-4 py-2 text-xs font-bold rounded-full text-m3-primary hover:bg-m3-surface-container transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newName.trim()}
                  className="min-h-[40px] px-5 py-2 text-xs font-bold rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
                >
                  Create project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

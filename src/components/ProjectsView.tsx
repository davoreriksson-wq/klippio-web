import React, { useEffect, useState } from 'react';
import { Archive, ArrowRight, Check, Edit3, Folder, Plus, Trash2 } from 'lucide-react';
import {
  FIELD_LIMITS,
  formatSecondsToDuration,
  parseDurationToSeconds,
  type FilmClip,
  type FilmProject,
  type FilmProjectInput,
  type UserPreferencesInput,
} from '../types/clip';

interface ProjectsViewProps {
  projects: FilmProject[];
  clips: FilmClip[];
  preferences: UserPreferencesInput;
  onCreateProject: (input: FilmProjectInput) => Promise<void>;
  onUpdateProject: (projectId: string, input: FilmProjectInput) => Promise<void>;
  onEditProjectModal: (project: FilmProject) => void;
  onDeleteProject: (projectId: string) => Promise<void>;
  onOpenProjectClips: (projectId: string) => void;
  onSavePreferences: (prefs: UserPreferencesInput) => Promise<void>;
}

export function ProjectsView({
  projects,
  clips,
  preferences,
  onCreateProject,
  onUpdateProject,
  onEditProjectModal,
  onDeleteProject,
  onOpenProjectClips,
  onSavePreferences,
}: ProjectsViewProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [prefDraft, setPrefDraft] = useState<UserPreferencesInput>(preferences);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsSaved, setPrefsSaved] = useState(false);

  useEffect(() => {
    setPrefDraft(preferences);
  }, [preferences]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      await onCreateProject({ name: name.trim(), description: description.trim(), archived: false });
      setName('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create project.');
    } finally {
      setCreating(false);
    }
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefsSaved(false);
    try {
      await onSavePreferences(prefDraft);
      setPrefsSaved(true);
      window.setTimeout(() => setPrefsSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save default camera settings.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const inputClass =
    'w-full px-4 py-2.5 text-sm rounded-2xl bg-m3-sheet text-m3-on-surface placeholder:text-m3-on-surface-variant/65 focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-shadow';

  return (
    <div className="max-w-4xl mx-auto px-6 sm:px-8 py-7 space-y-10">
      {/* Projects Section */}
      <section>
        <div className="mb-5">
          <h1 className="font-editorial text-2xl font-medium text-m3-on-surface">
            Projects &amp; productions
          </h1>
          <p className="text-sm text-m3-on-surface-variant mt-1">
            Every clip is logged inside a project. Click a project to open its film log.
          </p>
        </div>

        <form
          onSubmit={handleCreate}
          className="bg-m3-shell rounded-3xl p-5 space-y-3 mb-7"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.projectName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New project name (e.g. Northern Documentary)"
              className={inputClass}
            />
            <input
              type="text"
              maxLength={FIELD_LIMITS.projectDescription}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description or client (optional)"
              className={inputClass}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating || !name.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{creating ? 'Creating...' : 'Create project'}</span>
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" className="text-sm text-[#DC2626] dark:text-[#F87171] mb-4">
            {error}
          </p>
        )}

        {projects.length === 0 ? (
          <div className="py-12 text-center rounded-3xl bg-m3-shell">
            <p className="text-sm text-m3-on-surface-variant">
              No projects created yet. Create your first project above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {projects.map((proj) => {
              const projClips = clips.filter((c) => c.projectId === proj.id);
              const totalSec = projClips.reduce(
                (acc, c) => acc + parseDurationToSeconds(c.duration),
                0,
              );
              const uniqueDays = new Set(projClips.map((c) => c.shootDate).filter(Boolean)).size;

              return (
                <div
                  key={proj.id}
                  className="bg-m3-shell hover:bg-m3-surface-container rounded-3xl p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <Folder className="w-4 h-4 text-m3-primary shrink-0" />
                      <button
                        type="button"
                        onClick={() => onOpenProjectClips(proj.id)}
                        className="font-editorial text-lg font-medium text-m3-on-surface hover:text-m3-primary transition-colors text-left truncate cursor-pointer"
                      >
                        {proj.name}
                      </button>
                      {proj.archived && (
                        <span className="text-xs text-m3-on-surface-variant shrink-0">
                          Archived
                        </span>
                      )}
                    </div>
                    {proj.description && (
                      <p className="text-xs text-m3-on-surface-variant mt-1.5 line-clamp-2">
                        {proj.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-m3-on-surface-variant mt-3 font-mono tabular-nums">
                      <span>
                        {projClips.length} {projClips.length === 1 ? 'clip' : 'clips'}
                      </span>
                      {uniqueDays > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {uniqueDays} {uniqueDays === 1 ? 'day' : 'days'}
                          </span>
                        </>
                      )}
                      {totalSec > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatSecondsToDuration(totalSec)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenProjectClips(proj.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full bg-m3-primary-container text-m3-on-primary-container hover:brightness-95 transition-all whitespace-nowrap cursor-pointer"
                    >
                      <span>Open log</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditProjectModal(proj)}
                        title="Edit project"
                        className="p-2 rounded-full text-m3-on-surface-variant hover:bg-m3-sheet transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateProject(proj.id, {
                            name: proj.name,
                            description: proj.description,
                            archived: !proj.archived,
                          })
                        }
                        title={proj.archived ? 'Restore project' : 'Archive project'}
                        className="p-2 rounded-full text-m3-on-surface-variant hover:bg-m3-sheet transition-colors cursor-pointer"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                      {confirmDeleteId === proj.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 text-xs rounded-full text-m3-on-surface-variant cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteProject(proj.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-3 py-1 text-xs font-medium rounded-full bg-[#DC2626] text-white cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(proj.id)}
                          title="Delete project"
                          className="p-2 rounded-full text-m3-on-surface-variant hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-m3-sheet transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Camera Defaults (Borderless Tonal Block) */}
      <section className="pt-4">
        <div className="mb-4">
          <h2 className="font-editorial text-xl font-medium text-m3-on-surface">
            Default camera metadata
          </h2>
          <p className="text-sm text-m3-on-surface-variant mt-1">
            Automatically pre-filled whenever you log new clips in your projects.
          </p>
        </div>

        <form
          onSubmit={handleSavePrefs}
          className="bg-m3-shell rounded-3xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-m3-on-surface-variant mb-1.5">
                Default camera
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.camera}
                value={prefDraft.defaultCamera}
                onChange={(e) =>
                  setPrefDraft((p) => ({ ...p, defaultCamera: e.target.value }))
                }
                placeholder="e.g. Sony FX3"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-m3-on-surface-variant mb-1.5">
                Default lens
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.lens}
                value={prefDraft.defaultLens}
                onChange={(e) => setPrefDraft((p) => ({ ...p, defaultLens: e.target.value }))}
                placeholder="e.g. 35mm f/1.4 GM"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-m3-on-surface-variant mb-1.5">
                Resolution
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.resolution}
                value={prefDraft.defaultResolution}
                onChange={(e) =>
                  setPrefDraft((p) => ({ ...p, defaultResolution: e.target.value }))
                }
                placeholder="4K UHD"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-m3-on-surface-variant mb-1.5">
                Frame rate (FPS)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.fps}
                value={prefDraft.defaultFps}
                onChange={(e) => setPrefDraft((p) => ({ ...p, defaultFps: e.target.value }))}
                placeholder="25 fps"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-m3-on-surface-variant mb-1.5">
                Codec / Color profile
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.codec}
                value={prefDraft.defaultCodec}
                onChange={(e) => setPrefDraft((p) => ({ ...p, defaultCodec: e.target.value }))}
                placeholder="e.g. XAVC S-I · S-Log3"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-medium text-[#16A34A] dark:text-[#4ADE80] inline-flex items-center gap-1">
              {prefsSaved && (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </>
              )}
            </span>
            <button
              type="submit"
              disabled={savingPrefs}
              className="px-5 py-2.5 text-xs font-medium rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {savingPrefs ? 'Saving...' : 'Save defaults'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

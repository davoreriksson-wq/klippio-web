import React, { useEffect, useRef, useState } from 'react';
import { FileVideo, FolderPlus, Plus, Star, X } from 'lucide-react';
import {
  CLIP_RATINGS,
  FIELD_LIMITS,
  RATING_LABELS,
  extractLocalVideoMetadata,
  getTodayIsoDate,
  sanitizeTags,
  type ClipRating,
  type FilmClipInput,
  type FilmProject,
  type FilmProjectInput,
  type UserPreferencesInput,
} from '../types/clip';

interface ClipFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: FilmClipInput) => Promise<void>;
  onQuickCreateProject: (input: FilmProjectInput) => Promise<string>;
  projects: FilmProject[];
  activeProjectId: string | null;
  existingTags: string[];
  preferences: UserPreferencesInput;
  initialValues?: Partial<FilmClipInput>;
  mode?: 'create' | 'duplicate';
}

function buildInitialState(
  preferences: UserPreferencesInput,
  defaultProjectId: string,
  initialValues?: Partial<FilmClipInput>,
): FilmClipInput {
  return {
    projectId: initialValues?.projectId || defaultProjectId,
    filename: initialValues?.filename ?? '',
    title: initialValues?.title ?? '',
    shootDate: initialValues?.shootDate ?? getTodayIsoDate(),
    shootTime: initialValues?.shootTime ?? '',
    scene: initialValues?.scene ?? '',
    take: initialValues?.take ?? '',
    roll: initialValues?.roll ?? '',
    duration: initialValues?.duration ?? '',
    timecode: initialValues?.timecode ?? '',
    camera: initialValues?.camera ?? preferences.defaultCamera ?? '',
    lens: initialValues?.lens ?? preferences.defaultLens ?? '',
    resolution: initialValues?.resolution ?? preferences.defaultResolution ?? '',
    fps: initialValues?.fps ?? preferences.defaultFps ?? '',
    codec: initialValues?.codec ?? preferences.defaultCodec ?? '',
    iso: initialValues?.iso ?? '',
    shutter: initialValues?.shutter ?? '',
    aperture: initialValues?.aperture ?? '',
    audio: initialValues?.audio ?? '',
    location: initialValues?.location ?? '',
    storagePath: initialValues?.storagePath ?? '',
    fileSizeMb: initialValues?.fileSizeMb ?? 0,
    rating: initialValues?.rating ?? 'usable',
    favorite: initialValues?.favorite ?? false,
    tags: initialValues?.tags ? [...initialValues.tags] : [],
    notes: initialValues?.notes ?? '',
  };
}

export function ClipFormModal({
  open,
  onClose,
  onSubmit,
  onQuickCreateProject,
  projects,
  activeProjectId,
  existingTags,
  preferences,
  initialValues,
  mode = 'create',
}: ClipFormModalProps) {
  const activeProjects = projects.filter((p) => !p.archived);
  const fallbackProjectId = activeProjectId || activeProjects[0]?.id || '';

  const [form, setForm] = useState<FilmClipInput>(() =>
    buildInitialState(preferences, fallbackProjectId, initialValues),
  );
  const [creatingInlineProject, setCreatingInlineProject] = useState(false);
  const [inlineProjectName, setInlineProjectName] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractedNote, setExtractedNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      const defProj = activeProjectId || activeProjects[0]?.id || '';
      setForm(buildInitialState(preferences, defProj, initialValues));
      setCreatingInlineProject(activeProjects.length === 0);
      setInlineProjectName('');
      setTagInput('');
      setExtractedNote(null);
      setError(null);
    }
  }, [open, activeProjectId, preferences, initialValues]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const updateField = <K extends keyof FilmClipInput>(key: K, value: FilmClipInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const addTag = (raw: string) => {
    const cleaned = raw.trim().toLowerCase().slice(0, FIELD_LIMITS.tagMaxLength);
    if (!cleaned) return;
    setForm((prev) => ({
      ...prev,
      tags: sanitizeTags([...prev.tags, cleaned]),
    }));
    setTagInput('');
  };

  const removeTag = (tagToRemove: string) => {
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tagToRemove),
    }));
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(tagInput);
    } else if (e.key === 'Backspace' && !tagInput && form.tags.length > 0) {
      removeTag(form.tags[form.tags.length - 1]);
    }
  };

  const handleFileInspect = async (file: File | undefined) => {
    if (!file) return;
    setExtracting(true);
    setExtractedNote(null);
    try {
      const meta = await extractLocalVideoMetadata(file);
      const baseTitle = meta.filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setForm((prev) => ({
        ...prev,
        filename: meta.filename,
        title: prev.title || baseTitle,
        shootDate: meta.shootDate || prev.shootDate,
        shootTime: meta.shootTime || prev.shootTime,
        duration: meta.duration || prev.duration,
        resolution: meta.resolution || prev.resolution,
        fileSizeMb: meta.fileSizeMb || prev.fileSizeMb,
      }));
      setExtractedNote(
        `Loaded filename, date${meta.duration ? `, duration (${meta.duration})` : ''}${
          meta.resolution ? `, and ${meta.resolution}` : ''
        } locally.`,
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.filename.trim()) {
      setError('Enter a filename for the film clip.');
      return;
    }
    if (!form.shootDate.trim()) {
      setError('Choose a shoot date.');
      return;
    }

    let resolvedProjectId = form.projectId;
    if (creatingInlineProject) {
      if (!inlineProjectName.trim()) {
        setError('Enter a name for the project this clip belongs to.');
        return;
      }
    } else if (!resolvedProjectId) {
      setError('Select a project for this clip or create a new one.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (creatingInlineProject) {
        resolvedProjectId = await onQuickCreateProject({
          name: inlineProjectName.trim(),
          description: '',
          archived: false,
        });
      }

      const pendingTags = tagInput.trim() ? [...form.tags, tagInput.trim()] : form.tags;
      await onSubmit({
        ...form,
        projectId: resolvedProjectId,
        tags: sanitizeTags(pendingTags),
        title: form.title.trim() || form.filename.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the clip. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const suggestedTags = existingTags.filter((t) => !form.tags.includes(t)).slice(0, 8);
  const inputClass =
    'w-full min-w-0 px-3.5 py-2.5 text-sm rounded-2xl bg-m3-surface-container text-m3-on-surface placeholder:text-m3-on-surface-variant/65 focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-shadow';
  const labelClass = 'block text-xs font-medium text-m3-on-surface-variant mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 bg-m3-sheet text-m3-on-surface flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clip-modal-title"
    >
      {/* Material Design 3 Full-Screen Top App Bar */}
      <header className="h-16 px-4 sm:px-6 bg-m3-shell shrink-0 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:bg-m3-surface-container-high hover:text-m3-on-surface transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={2} />
          </button>
          <h2
            id="clip-modal-title"
            className="font-editorial text-lg sm:text-xl text-m3-on-surface truncate"
          >
            {mode === 'duplicate' ? 'Log new take' : 'Log film clip'}
          </h2>
        </div>

        <button
          type="submit"
          form="clip-log-form"
          disabled={saving}
          className="min-h-[40px] px-5 py-2 text-xs sm:text-sm font-bold rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save clip'}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <form
          id="clip-log-form"
          onSubmit={handleSubmit}
          className="w-full max-w-3xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6 pb-16"
        >
          {/* Project Context (Borderless Tonal Block) */}
          <div className="p-4 rounded-2xl bg-m3-surface-container space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="clip-project" className="text-xs font-semibold text-m3-on-surface">
                Project *
              </label>
              {activeProjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCreatingInlineProject((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-m3-primary hover:bg-m3-surface-container transition-colors cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>{creatingInlineProject ? 'Choose existing' : 'Create new project'}</span>
                </button>
              )}
            </div>

            {creatingInlineProject ? (
              <input
                id="clip-project"
                type="text"
                required
                maxLength={FIELD_LIMITS.projectName}
                value={inlineProjectName}
                onChange={(e) => setInlineProjectName(e.target.value)}
                placeholder="New project name (e.g. Summer Film 2026)"
                className="w-full px-3.5 py-2.5 text-sm rounded-2xl bg-m3-sheet text-m3-on-surface placeholder:text-m3-on-surface-variant/65 focus:outline-none focus:ring-2 focus:ring-m3-primary/35"
              />
            ) : (
              <select
                id="clip-project"
                required
                value={form.projectId}
                onChange={(e) => updateField('projectId', e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-2xl bg-m3-sheet text-m3-on-surface focus:outline-none focus:ring-2 focus:ring-m3-primary/35 cursor-pointer"
              >
                {projects
                  .filter((p) => !p.archived || p.id === form.projectId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            )}
          </div>

          {/* Local video metadata reader */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-m3-surface-container">
            <div>
              <p className="text-sm font-medium text-m3-on-surface">
                Read metadata from local video file
              </p>
              <p className="text-xs text-m3-on-surface-variant mt-0.5">
                Auto-fills filename, date, resolution, and duration directly in your browser.
              </p>
              {extractedNote && (
                <p className="text-xs font-medium text-m3-primary mt-1">{extractedNote}</p>
              )}
            </div>
            <div className="shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,.mov,.mp4,.mxf,.r3d,.braw,.mkv"
                className="hidden"
                onChange={(e) => void handleFileInspect(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={extracting}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full bg-m3-sheet text-m3-on-surface hover:bg-m3-surface-high transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileVideo className="w-3.5 h-3.5 text-m3-primary" />
                <span>{extracting ? 'Reading file...' : 'Choose video file'}</span>
              </button>
            </div>
          </div>

          {/* Core Identity & Date */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="clip-filename" className={labelClass}>
                  Filename *
                </label>
                <input
                  id="clip-filename"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.filename}
                  value={form.filename}
                  onChange={(e) => updateField('filename', e.target.value)}
                  placeholder="A004_C012_1224.MOV"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="clip-title" className={labelClass}>
                  Title / Description
                </label>
                <input
                  id="clip-title"
                  type="text"
                  maxLength={FIELD_LIMITS.title}
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="Morning light over the harbor"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="clip-date" className={labelClass}>
                  Shoot date *
                </label>
                <input
                  id="clip-date"
                  type="date"
                  required
                  value={form.shootDate}
                  onChange={(e) => updateField('shootDate', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="clip-time" className={labelClass}>
                  Time
                </label>
                <input
                  id="clip-time"
                  type="time"
                  value={form.shootTime}
                  onChange={(e) => updateField('shootTime', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
              <div className="min-w-0 flex-1">
                <span className={labelClass}>Rating</span>
                <div
                  role="group"
                  aria-label="Clip rating"
                  className="flex flex-wrap items-center gap-2"
                >
                  {CLIP_RATINGS.map((r: ClipRating) => {
                    const isActive = form.rating === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => updateField('rating', r)}
                        className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-m3-primary-container text-m3-on-primary-container font-bold'
                            : 'bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high hover:text-m3-on-surface'
                        }`}
                      >
                        {RATING_LABELS[r]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="shrink-0">
                <button
                  type="button"
                  aria-pressed={form.favorite}
                  onClick={() => updateField('favorite', !form.favorite)}
                  className={`min-h-[38px] inline-flex items-center gap-2 px-4 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    form.favorite
                      ? 'bg-m3-tertiary-container text-m3-on-tertiary-container font-bold'
                      : 'bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high hover:text-m3-on-surface'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${form.favorite ? 'fill-current' : ''}`} strokeWidth={2} />
                  <span>{form.favorite ? 'Favorite' : 'Mark favorite'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Technical Metadata */}
          <div className="pt-2 space-y-4">
            <h3 className="text-xs font-semibold text-m3-on-surface">
              Camera data &amp; clip info
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div>
                <label htmlFor="clip-scene" className={labelClass}>
                  Scene
                </label>
                <input
                  id="clip-scene"
                  type="text"
                  maxLength={FIELD_LIMITS.scene}
                  value={form.scene}
                  onChange={(e) => updateField('scene', e.target.value)}
                  placeholder="Scene 04"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="clip-take" className={labelClass}>
                  Take
                </label>
                <input
                  id="clip-take"
                  type="text"
                  maxLength={FIELD_LIMITS.take}
                  value={form.take}
                  onChange={(e) => updateField('take', e.target.value)}
                  placeholder="Take 2"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="clip-roll" className={labelClass}>
                  Card / Roll
                </label>
                <input
                  id="clip-roll"
                  type="text"
                  maxLength={FIELD_LIMITS.roll}
                  value={form.roll}
                  onChange={(e) => updateField('roll', e.target.value)}
                  placeholder="A004"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="clip-duration" className={labelClass}>
                  Duration
                </label>
                <input
                  id="clip-duration"
                  type="text"
                  maxLength={FIELD_LIMITS.duration}
                  value={form.duration}
                  onChange={(e) => updateField('duration', e.target.value)}
                  placeholder="01:24"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="clip-camera" className={labelClass}>
                  Camera
                </label>
                <input
                  id="clip-camera"
                  type="text"
                  maxLength={FIELD_LIMITS.camera}
                  value={form.camera}
                  onChange={(e) => updateField('camera', e.target.value)}
                  placeholder="Sony FX3"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="clip-lens" className={labelClass}>
                  Lens
                </label>
                <input
                  id="clip-lens"
                  type="text"
                  maxLength={FIELD_LIMITS.lens}
                  value={form.lens}
                  onChange={(e) => updateField('lens', e.target.value)}
                  placeholder="35mm f/1.4 GM"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="clip-codec" className={labelClass}>
                  Codec / Color profile
                </label>
                <input
                  id="clip-codec"
                  type="text"
                  maxLength={FIELD_LIMITS.codec}
                  value={form.codec}
                  onChange={(e) => updateField('codec', e.target.value)}
                  placeholder="ProRes 422 · S-Log3"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
              <div className="col-span-2 sm:col-span-2">
                <label htmlFor="clip-resolution" className={labelClass}>
                  Resolution
                </label>
                <input
                  id="clip-resolution"
                  type="text"
                  maxLength={FIELD_LIMITS.resolution}
                  value={form.resolution}
                  onChange={(e) => updateField('resolution', e.target.value)}
                  placeholder="4K UHD"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="clip-fps" className={labelClass}>
                  FPS
                </label>
                <input
                  id="clip-fps"
                  type="text"
                  maxLength={FIELD_LIMITS.fps}
                  value={form.fps}
                  onChange={(e) => updateField('fps', e.target.value)}
                  placeholder="25 fps"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="clip-iso" className={labelClass}>
                  ISO
                </label>
                <input
                  id="clip-iso"
                  type="text"
                  maxLength={FIELD_LIMITS.iso}
                  value={form.iso}
                  onChange={(e) => updateField('iso', e.target.value)}
                  placeholder="800"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="clip-aperture" className={labelClass}>
                  Aperture
                </label>
                <input
                  id="clip-aperture"
                  type="text"
                  maxLength={FIELD_LIMITS.aperture}
                  value={form.aperture}
                  onChange={(e) => updateField('aperture', e.target.value)}
                  placeholder="f/2.0"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="clip-timecode" className={labelClass}>
                  Timecode
                </label>
                <input
                  id="clip-timecode"
                  type="text"
                  maxLength={FIELD_LIMITS.timecode}
                  value={form.timecode}
                  onChange={(e) => updateField('timecode', e.target.value)}
                  placeholder="01:14:22:08"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="clip-shutter" className={labelClass}>
                  Shutter
                </label>
                <input
                  id="clip-shutter"
                  type="text"
                  maxLength={FIELD_LIMITS.shutter}
                  value={form.shutter}
                  onChange={(e) => updateField('shutter', e.target.value)}
                  placeholder="1/50"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="clip-audio" className={labelClass}>
                  Audio
                </label>
                <input
                  id="clip-audio"
                  type="text"
                  maxLength={FIELD_LIMITS.audio}
                  value={form.audio}
                  onChange={(e) => updateField('audio', e.target.value)}
                  placeholder="Lav ch1 + Boom ch2"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="clip-location" className={labelClass}>
                  Location
                </label>
                <input
                  id="clip-location"
                  type="text"
                  maxLength={FIELD_LIMITS.location}
                  value={form.location}
                  onChange={(e) => updateField('location', e.target.value)}
                  placeholder="Harbor District, Stockholm"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="clip-storage" className={labelClass}>
                  Storage / Drive
                </label>
                <input
                  id="clip-storage"
                  type="text"
                  maxLength={FIELD_LIMITS.storagePath}
                  value={form.storagePath}
                  onChange={(e) => updateField('storagePath', e.target.value)}
                  placeholder="SSD_02 / 2026_Winter / A004"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </div>

          {/* Tags & Notes */}
          <div className="pt-2 space-y-4">
            <div>
              <label htmlFor="clip-tags" className={labelClass}>
                Tags ({form.tags.length}/{FIELD_LIMITS.maxTags})
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="clip-tags"
                  type="text"
                  maxLength={FIELD_LIMITS.tagMaxLength}
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                  placeholder="Type a tag and press Enter"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => addTag(tagInput)}
                  disabled={!tagInput.trim() || form.tags.length >= FIELD_LIMITS.maxTags}
                  className="px-4 py-2.5 text-xs font-medium rounded-full bg-m3-surface-container text-m3-on-surface hover:bg-m3-surface-high disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Add
                </button>
              </div>

              {form.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2.5">
                  {form.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => removeTag(tag)}
                      title="Remove tag"
                      className="inline-flex items-center gap-1 text-xs font-medium text-m3-primary hover:text-[#DC2626] dark:hover:text-[#F87171] transition-colors cursor-pointer"
                    >
                      <span>{tag}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}

              {suggestedTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-m3-on-surface-variant">
                  <span>Existing:</span>
                  {suggestedTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => addTag(tag)}
                      className="inline-flex items-center gap-0.5 hover:text-m3-on-surface transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{tag}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="clip-notes" className={labelClass}>
                Director &amp; editing notes
              </label>
              <textarea
                id="clip-notes"
                rows={4}
                maxLength={FIELD_LIMITS.notes}
                value={form.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="Notes on lighting, audio, dialogue, or edit cues..."
                className={`${inputClass} resize-y leading-relaxed`}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-[#DC2626] dark:text-[#F87171]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-5 py-2.5 text-sm font-medium rounded-full text-m3-primary hover:bg-m3-surface-container transition-colors whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-6 py-2.5 text-sm font-bold rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save clip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

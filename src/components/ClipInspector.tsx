import React, { useEffect, useState } from 'react';
import { Check, Copy, Edit3, Plus, Star, Trash2, X } from 'lucide-react';
import {
  CLIP_RATINGS,
  FIELD_LIMITS,
  RATING_LABELS,
  formatFileSize,
  formatSwedishDateFull,
  sanitizeTags,
  type ClipRating,
  type FilmClip,
  type FilmClipInput,
  type FilmProject,
} from '../types/clip';

interface ClipInspectorProps {
  clip: FilmClip | null;
  projects: FilmProject[];
  existingTags: string[];
  onClose: () => void;
  onSave: (clipId: string, input: FilmClipInput) => Promise<void>;
  onToggleFavorite: (clip: FilmClip) => Promise<void>;
  onDuplicate: (clip: FilmClip) => void;
  onDelete: (clipId: string) => Promise<void>;
  onSelectTag: (tag: string) => void;
}

function clipToInput(clip: FilmClip): FilmClipInput {
  return {
    projectId: clip.projectId,
    filename: clip.filename,
    title: clip.title,
    shootDate: clip.shootDate,
    shootTime: clip.shootTime,
    scene: clip.scene,
    take: clip.take,
    roll: clip.roll,
    duration: clip.duration,
    timecode: clip.timecode,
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
    fileSizeMb: clip.fileSizeMb,
    rating: clip.rating,
    favorite: clip.favorite,
    tags: [...clip.tags],
    notes: clip.notes,
  };
}

export function ClipInspector({
  clip,
  projects,
  existingTags,
  onClose,
  onSave,
  onToggleFavorite,
  onDuplicate,
  onDelete,
  onSelectTag,
}: ClipInspectorProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FilmClipInput | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEditing(false);
    setConfirmDelete(false);
    setError(null);
    setTagInput('');
    setDraft(clip ? clipToInput(clip) : null);
  }, [clip?.id]);

  if (!clip || !draft) return null;

  const projectName = projects.find((p) => p.id === clip.projectId)?.name ?? '';

  const handleCopyFilename = async () => {
    try {
      await navigator.clipboard.writeText(clip.filename);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  };

  const updateDraft = <K extends keyof FilmClipInput>(key: K, value: FilmClipInput[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const addDraftTag = (raw: string) => {
    const cleaned = raw.trim().toLowerCase().slice(0, FIELD_LIMITS.tagMaxLength);
    if (!cleaned || !draft) return;
    updateDraft('tags', sanitizeTags([...draft.tags, cleaned]));
    setTagInput('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.filename.trim()) {
      setError('Filename is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const mergedTags = tagInput.trim()
        ? sanitizeTags([...draft.tags, tagInput.trim()])
        : draft.tags;
      await onSave(clip.id, {
        ...draft,
        tags: mergedTags,
        title: draft.title.trim() || draft.filename.trim(),
      });
      setTagInput('');
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(clip.id);
      setConfirmDelete(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the clip.');
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2 text-sm rounded-xl bg-m3-surface-container text-m3-on-surface focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-shadow';
  const labelClass = 'block text-xs font-medium text-m3-on-surface-variant mb-1';

  const techRows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: 'Camera', value: clip.camera },
    { label: 'Lens', value: clip.lens },
    { label: 'Resolution', value: clip.resolution, mono: true },
    { label: 'Frame rate', value: clip.fps, mono: true },
    { label: 'Codec / Profile', value: clip.codec },
    { label: 'Duration', value: clip.duration, mono: true },
    { label: 'Timecode', value: clip.timecode, mono: true },
    { label: 'ISO', value: clip.iso, mono: true },
    { label: 'Shutter', value: clip.shutter, mono: true },
    { label: 'Aperture', value: clip.aperture, mono: true },
    { label: 'Scene', value: clip.scene },
    { label: 'Take', value: clip.take },
    { label: 'Card / Roll', value: clip.roll, mono: true },
    { label: 'Audio', value: clip.audio },
    { label: 'Location', value: clip.location },
    { label: 'Storage', value: clip.storagePath, mono: true },
    { label: 'File size', value: formatFileSize(clip.fileSizeMb), mono: true },
  ].filter((row) => row.value.trim().length > 0);

  return (
    <aside className="w-full lg:w-[376px] xl:w-[404px] shrink-0 bg-m3-sheet lg:rounded-[20px] flex flex-col h-full overflow-hidden">
      {/* Top inspector bar (borderless) */}
      <div className="px-6 pt-5 pb-3 flex items-center justify-between gap-3 shrink-0">
        <span className="text-xs font-semibold text-m3-on-surface-variant truncate">
          Clip details
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void onToggleFavorite(clip)}
            aria-label={clip.favorite ? 'Remove from favorites' : 'Add to favorites'}
            title={clip.favorite ? 'Remove from favorites' : 'Add to favorites'}
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              clip.favorite
                ? 'text-[#D97706] dark:text-[#FBBF24] hover:bg-m3-surface-container'
                : 'text-m3-on-surface-variant hover:bg-m3-surface-container'
            }`}
          >
            <Star className={`w-4 h-4 ${clip.favorite ? 'fill-current' : ''}`} />
          </button>
          {!editing && (
            <button
              type="button"
              onClick={() => {
                setDraft(clipToInput(clip));
                setEditing(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-m3-surface-container text-m3-on-surface hover:bg-m3-surface-high transition-colors whitespace-nowrap cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close clip details"
            className="p-2 rounded-full text-m3-on-surface-variant hover:bg-m3-surface-container transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 pb-6 pt-2">
        {!editing ? (
          <div className="space-y-6">
            {/* Editorial Title & Filename */}
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-m3-on-surface-variant mb-2">
                <span>{formatSwedishDateFull(clip.shootDate)}</span>
                {clip.shootTime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{clip.shootTime}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-m3-primary">
                  {RATING_LABELS[clip.rating]}
                </span>
              </div>

              <h2 className="font-editorial text-2xl leading-snug font-medium text-m3-on-surface [text-wrap:balance]">
                {clip.title}
              </h2>

              <div className="mt-3.5 flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-2xl bg-m3-shell">
                <span className="font-mono text-xs text-m3-on-surface truncate">
                  {clip.filename}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyFilename()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-m3-primary hover:bg-m3-surface-container transition-colors shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {projectName && (
                <p className="mt-3 text-xs text-m3-on-surface-variant">
                  Project:{' '}
                  <span className="font-medium text-m3-on-surface">{projectName}</span>
                </p>
              )}
            </div>

            {/* Director & Editing Notes */}
            <div className="p-4 rounded-2xl bg-m3-shell">
              <h3 className="text-xs font-semibold text-m3-on-surface-variant mb-2">
                Notes
              </h3>
              {clip.notes.trim() ? (
                <p className="text-sm leading-7 text-m3-on-surface whitespace-pre-wrap">
                  {clip.notes}
                </p>
              ) : (
                <p className="text-sm italic text-m3-on-surface-variant/70">
                  No notes added yet.
                </p>
              )}
            </div>

            {/* Tags */}
            <div>
              <h3 className="text-xs font-semibold text-m3-on-surface-variant mb-2">
                Tags
              </h3>
              {clip.tags.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm">
                  {clip.tags.map((tag, idx) => (
                    <React.Fragment key={tag}>
                      <button
                        type="button"
                        onClick={() => onSelectTag(tag)}
                        className="text-m3-primary font-medium hover:underline cursor-pointer"
                      >
                        {tag}
                      </button>
                      {idx < clip.tags.length - 1 && (
                        <span aria-hidden="true" className="text-m3-on-surface-variant/50">
                          ·
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-m3-on-surface-variant/70">No tags</p>
              )}
            </div>

            {/* Technical Metadata Sheet */}
            <div>
              <h3 className="text-xs font-semibold text-m3-on-surface-variant mb-2">
                Technical metadata
              </h3>
              {techRows.length > 0 ? (
                <dl className="space-y-1">
                  {techRows.map((row) => (
                    <div
                      key={row.label}
                      className="py-1.5 px-2.5 -mx-2.5 rounded-xl flex items-baseline justify-between gap-4 text-sm hover:bg-m3-shell transition-colors"
                    >
                      <dt className="text-xs text-m3-on-surface-variant shrink-0">
                        {row.label}
                      </dt>
                      <dd
                        className={`text-right text-m3-on-surface break-words ${
                          row.mono ? 'font-mono text-xs tabular-nums' : ''
                        }`}
                      >
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-m3-on-surface-variant/70">
                  No technical metadata entered.
                </p>
              )}
            </div>

            {/* Bottom Actions (Borderless Tonal) */}
            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => onDuplicate(clip)}
                className="w-full px-4 py-2.5 text-xs font-medium rounded-full bg-m3-surface-container text-m3-on-surface hover:bg-m3-surface-high transition-colors cursor-pointer"
              >
                Log new take with same camera data
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#DC2626]/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete clip</span>
                </button>
              ) : (
                <div className="p-3.5 rounded-2xl bg-[#FEF2F2] dark:bg-[#DC2626]/15 space-y-2.5">
                  <p className="text-xs text-[#991B1B] dark:text-[#FCA5A5]">
                    Delete the log entry for <span className="font-mono">{clip.filename}</span>?
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-1.5 text-xs font-medium rounded-full text-m3-on-surface-variant hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete()}
                      disabled={deleting}
                      className="px-3.5 py-1.5 text-xs font-medium rounded-full bg-[#DC2626] text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                    >
                      {deleting ? 'Deleting...' : 'Confirm'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Inline Edit Form (Borderless Tonal Fields) */
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className={labelClass}>Filename *</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.filename}
                value={draft.filename}
                onChange={(e) => updateDraft('filename', e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className={labelClass}>Title</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.title}
                value={draft.title}
                onChange={(e) => updateDraft('title', e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Date *</label>
                <input
                  type="date"
                  required
                  value={draft.shootDate}
                  onChange={(e) => updateDraft('shootDate', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>Time</label>
                <input
                  type="time"
                  value={draft.shootTime}
                  onChange={(e) => updateDraft('shootTime', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Project</label>
                <select
                  value={draft.projectId}
                  onChange={(e) => updateDraft('projectId', e.target.value)}
                  className={inputClass}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Rating</label>
                <select
                  value={draft.rating}
                  onChange={(e) => updateDraft('rating', e.target.value as ClipRating)}
                  className={inputClass}
                >
                  {CLIP_RATINGS.map((r) => (
                    <option key={r} value={r}>
                      {RATING_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelClass}>Notes</label>
              <textarea
                rows={4}
                maxLength={FIELD_LIMITS.notes}
                value={draft.notes}
                onChange={(e) => updateDraft('notes', e.target.value)}
                className={`${inputClass} resize-y leading-relaxed`}
              />
            </div>

            <div>
              <label className={labelClass}>
                Tags ({draft.tags.length}/{FIELD_LIMITS.maxTags})
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.tagMaxLength}
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addDraftTag(tagInput);
                    }
                  }}
                  placeholder="New tag..."
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => addDraftTag(tagInput)}
                  disabled={!tagInput.trim()}
                  className="px-3 py-2 text-xs font-medium rounded-full bg-m3-surface-container text-m3-on-surface hover:bg-m3-surface-high disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {draft.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {draft.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        updateDraft(
                          'tags',
                          draft.tags.filter((t) => t !== tag),
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-m3-primary hover:text-[#DC2626] cursor-pointer"
                    >
                      <span>{tag}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
              {existingTags.filter((t) => !draft.tags.includes(t)).length > 0 && (
                <div className="flex flex-wrap gap-2 mt-1.5 text-xs text-m3-on-surface-variant">
                  {existingTags
                    .filter((t) => !draft.tags.includes(t))
                    .slice(0, 6)
                    .map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => addDraftTag(t)}
                        className="hover:text-m3-on-surface cursor-pointer"
                      >
                        + {t}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div className="pt-2 grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Scene</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.scene}
                  value={draft.scene}
                  onChange={(e) => updateDraft('scene', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Take</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.take}
                  value={draft.take}
                  onChange={(e) => updateDraft('take', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Card / Roll</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.roll}
                  value={draft.roll}
                  onChange={(e) => updateDraft('roll', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Duration</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.duration}
                  value={draft.duration}
                  onChange={(e) => updateDraft('duration', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>Camera</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.camera}
                  value={draft.camera}
                  onChange={(e) => updateDraft('camera', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Lens</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.lens}
                  value={draft.lens}
                  onChange={(e) => updateDraft('lens', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Resolution</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.resolution}
                  value={draft.resolution}
                  onChange={(e) => updateDraft('resolution', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>FPS</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.fps}
                  value={draft.fps}
                  onChange={(e) => updateDraft('fps', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div className="col-span-2">
                <label className={labelClass}>Codec / Color profile</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.codec}
                  value={draft.codec}
                  onChange={(e) => updateDraft('codec', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Timecode</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.timecode}
                  value={draft.timecode}
                  onChange={(e) => updateDraft('timecode', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>ISO</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.iso}
                  value={draft.iso}
                  onChange={(e) => updateDraft('iso', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>Shutter</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.shutter}
                  value={draft.shutter}
                  onChange={(e) => updateDraft('shutter', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>Aperture</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.aperture}
                  value={draft.aperture}
                  onChange={(e) => updateDraft('aperture', e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div className="col-span-2">
                <label className={labelClass}>Audio</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.audio}
                  value={draft.audio}
                  onChange={(e) => updateDraft('audio', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="col-span-2">
                <label className={labelClass}>Location</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.location}
                  value={draft.location}
                  onChange={(e) => updateDraft('location', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="col-span-2">
                <label className={labelClass}>Storage</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.storagePath}
                  value={draft.storagePath}
                  onChange={(e) => updateDraft('storagePath', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs text-[#DC2626] dark:text-[#F87171]">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(clipToInput(clip));
                  setEditing(false);
                }}
                className="px-4 py-2 text-xs font-medium rounded-full text-m3-primary hover:bg-m3-surface-container cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-medium rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        )}
      </div>
    </aside>
  );
}

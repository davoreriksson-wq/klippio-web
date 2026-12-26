import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { FIELD_LIMITS, type FilmProject, type FilmProjectInput } from '../types/clip';

interface ProjectModalProps {
  open: boolean;
  project?: FilmProject | null;
  onClose: () => void;
  onSubmit: (input: FilmProjectInput) => Promise<void>;
}

export function ProjectModal({ open, project, onClose, onSubmit }: ProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(project?.name ?? '');
      setDescription(project?.description ?? '');
      setError(null);
    }
  }, [open, project]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a project name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        archived: project?.archived ?? false,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-m3-sheet rounded-[28px] shadow-2xl overflow-hidden">
        <div className="px-6 pt-6 pb-4 flex items-center justify-between gap-3">
          <h2
            id="project-modal-title"
            className="font-editorial text-xl font-medium text-m3-on-surface"
          >
            {project ? 'Edit project' : 'New film project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-high transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-4">
          <div>
            <label
              htmlFor="project-name-input"
              className="block text-xs font-medium text-m3-on-surface-variant mb-1.5"
            >
              Project name *
            </label>
            <input
              id="project-name-input"
              type="text"
              required
              autoFocus
              maxLength={FIELD_LIMITS.projectName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Autumn Documentary"
              className="w-full px-4 py-2.5 text-sm rounded-2xl bg-m3-surface-container text-m3-on-surface placeholder:text-m3-on-surface-variant/65 focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-shadow"
            />
          </div>

          <div>
            <label
              htmlFor="project-desc-input"
              className="block text-xs font-medium text-m3-on-surface-variant mb-1.5"
            >
              Description / Production notes
            </label>
            <textarea
              id="project-desc-input"
              rows={3}
              maxLength={FIELD_LIMITS.projectDescription}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief notes about the production, client, or camera setup (optional)"
              className="w-full px-4 py-2.5 text-sm rounded-2xl bg-m3-surface-container text-m3-on-surface placeholder:text-m3-on-surface-variant/65 focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-shadow resize-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#DC2626] dark:text-[#F87171]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-full text-m3-primary hover:bg-m3-surface-container transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-5 py-2 text-sm font-medium rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
            >
              {saving ? 'Saving...' : project ? 'Save' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

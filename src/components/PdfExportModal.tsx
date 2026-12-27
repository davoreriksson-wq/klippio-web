import { useEffect, useMemo, useState } from 'react';
import { Check, CheckSquare, FileText, Printer, Square, Star, X } from 'lucide-react';
import {
  DEFAULT_EXPORT_SECTIONS,
  LOG_RATING_LABELS,
  type FilmLog,
  type KlippioProject,
  type LogRating,
  type PdfExportConfig,
  type PdfExportSections,
} from '../types/klippio';

interface PdfExportModalProps {
  open: boolean;
  project: KlippioProject | null;
  logs: FilmLog[];
  lockedSingleLogId: string | null;
  onClose: () => void;
  onTriggerExport: (config: PdfExportConfig) => void;
}

const SECTION_OPTIONS: Array<{
  key: keyof PdfExportSections;
  label: string;
  description: string;
}> = [
  {
    key: 'projectInfo',
    label: 'Project info & crew',
    description: 'Project description, team roles, and general technical setup',
  },
  {
    key: 'rating',
    label: 'Rating & favorite',
    description: 'Usability status (Usable, Maybe, Not usable) and favorite mark',
  },
  {
    key: 'notes',
    label: 'Notes',
    description: 'Your personal notes and observations for each clip',
  },
  {
    key: 'generalTech',
    label: 'General specs',
    description: 'Container format, duration, file size, overall bitrate, date',
  },
  {
    key: 'videoTech',
    label: 'Video specs',
    description: 'Resolution, FPS, codec, bitrate, color profile, bit depth, aspect ratio',
  },
  {
    key: 'audioTech',
    label: 'Audio specs',
    description: 'Audio codec, channels, sample rate, bitrate, bit depth',
  },
];

function getRatingPillClass(rating: LogRating): string {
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

export function PdfExportModal({
  open,
  project,
  logs,
  lockedSingleLogId,
  onClose,
  onTriggerExport,
}: PdfExportModalProps) {
  const [clipScope, setClipScope] = useState<'all' | 'selected'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailMode, setDetailMode] = useState<'detailed' | 'custom'>('detailed');
  const [sections, setSections] = useState<PdfExportSections>({ ...DEFAULT_EXPORT_SECTIONS });

  useEffect(() => {
    if (!open) return;
    if (lockedSingleLogId) {
      setClipScope('selected');
      setSelectedIds([lockedSingleLogId]);
    } else {
      setClipScope('all');
      setSelectedIds(logs.map((l) => l.id));
    }
    setDetailMode('detailed');
    setSections({ ...DEFAULT_EXPORT_SECTIONS });
  }, [open, lockedSingleLogId, logs]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const singleLog = useMemo(
    () => (lockedSingleLogId ? logs.find((l) => l.id === lockedSingleLogId) ?? null : null),
    [lockedSingleLogId, logs],
  );

  if (!open || !project) return null;

  const effectiveSelectedIds = lockedSingleLogId
    ? singleLog
      ? [singleLog.id]
      : []
    : clipScope === 'all'
      ? logs.map((l) => l.id)
      : selectedIds;

  const effectiveSections: PdfExportSections =
    detailMode === 'detailed' ? { ...DEFAULT_EXPORT_SECTIONS } : sections;

  const hasAnySection = Object.values(effectiveSections).some(Boolean);
  const canExport = effectiveSelectedIds.length > 0 && hasAnySection;

  const toggleClipId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSection = (key: keyof PdfExportSections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExport = () => {
    if (!canExport) return;
    onTriggerExport({
      mode: detailMode,
      selectedLogIds: effectiveSelectedIds,
      sections: effectiveSections,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4 sm:p-6 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-export-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-m3-sheet rounded-[28px] shadow-2xl my-auto max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="pdf-export-title"
              className="font-headline text-xl text-m3-on-surface"
            >
              Export PDF
            </h2>
            <p className="text-xs text-m3-on-surface-variant mt-1 truncate">
              {lockedSingleLogId && singleLog
                ? `${project.name} · ${singleLog.title || singleLog.filename || 'Untitled clip'}`
                : `${project.name} · Landscape A4`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-high hover:text-m3-on-surface transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-6 pb-5 space-y-6">
          {/* 1. Clip Selection */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-sm text-m3-on-surface">
                {lockedSingleLogId ? 'Selected clip' : 'Which clips to include'}
              </h3>
              <span className="text-[11px] text-m3-on-surface-variant tabular-nums">
                {effectiveSelectedIds.length}{' '}
                {effectiveSelectedIds.length === 1 ? 'clip' : 'clips'}
              </span>
            </div>

            {lockedSingleLogId && singleLog ? (
              <div className="p-3.5 rounded-2xl bg-m3-shell flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-m3-on-surface truncate">
                      {singleLog.title || singleLog.filename || 'Untitled clip'}
                    </div>
                    {singleLog.filename && singleLog.title && singleLog.filename !== singleLog.title && (
                      <div className="text-[11px] text-m3-on-surface-variant truncate">
                        {singleLog.filename}
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${getRatingPillClass(singleLog.rating)}`}
                >
                  {LOG_RATING_LABELS[singleLog.rating]}
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  className="grid grid-cols-2 p-1 gap-1 rounded-full bg-m3-surface-container"
                  role="group"
                  aria-label="Clip export scope"
                >
                  <button
                    type="button"
                    aria-pressed={clipScope === 'all'}
                    onClick={() => setClipScope('all')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      clipScope === 'all'
                        ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                        : 'text-m3-on-surface-variant hover:bg-m3-surface-high'
                    }`}
                  >
                    All clips ({logs.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={clipScope === 'selected'}
                    onClick={() => setClipScope('selected')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      clipScope === 'selected'
                        ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                        : 'text-m3-on-surface-variant hover:bg-m3-surface-high'
                    }`}
                  >
                    Choose specific clips
                  </button>
                </div>

                {clipScope === 'selected' && (
                  <div className="p-3 rounded-2xl bg-m3-shell space-y-2.5">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="text-[11px] text-m3-on-surface-variant">
                        Select clips for export
                      </span>
                      <div className="flex items-center gap-3 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setSelectedIds(logs.map((l) => l.id))}
                          className="font-bold text-m3-primary hover:underline cursor-pointer"
                        >
                          Select all
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedIds([])}
                          className="text-m3-on-surface-variant hover:text-m3-on-surface cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    {logs.length === 0 ? (
                      <p className="text-xs text-m3-on-surface-variant px-1 py-3">
                        No film logs in this project yet.
                      </p>
                    ) : (
                      <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                        {logs.map((log) => {
                          const checked = selectedIds.includes(log.id);
                          return (
                            <button
                              key={log.id}
                              type="button"
                              onClick={() => toggleClipId(log.id)}
                              className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-m3-primary-container/50 text-m3-on-surface'
                                  : 'bg-m3-sheet/70 text-m3-on-surface-variant hover:bg-m3-surface-container'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {checked ? (
                                  <CheckSquare
                                    className="w-4 h-4 text-m3-primary shrink-0"
                                    strokeWidth={2}
                                  />
                                ) : (
                                  <Square
                                    className="w-4 h-4 text-m3-on-surface-variant shrink-0"
                                    strokeWidth={2}
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-m3-on-surface truncate">
                                    {log.title || log.filename || 'Untitled clip'}
                                  </div>
                                  {log.filename && log.title && log.filename !== log.title && (
                                    <div className="text-[10px] text-m3-on-surface-variant truncate">
                                      {log.filename}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {log.favorite && (
                                  <Star
                                    className="w-3.5 h-3.5 text-m3-tertiary fill-m3-tertiary"
                                    strokeWidth={2}
                                  />
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getRatingPillClass(log.rating)}`}
                                >
                                  {LOG_RATING_LABELS[log.rating]}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. Detail Level */}
          <section className="space-y-3">
            <h3 className="font-headline text-sm text-m3-on-surface">Detail level</h3>

            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              role="radiogroup"
              aria-label="Export detail level"
            >
              <button
                type="button"
                role="radio"
                aria-checked={detailMode === 'detailed'}
                onClick={() => setDetailMode('detailed')}
                className={`p-3.5 rounded-2xl text-left transition-colors cursor-pointer ${
                  detailMode === 'detailed'
                    ? 'bg-m3-primary-container text-m3-on-primary-container'
                    : 'bg-m3-shell text-m3-on-surface hover:bg-m3-surface-container'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline text-xs">Detailed info</span>
                  {detailMode === 'detailed' && (
                    <span className="w-5 h-5 rounded-full bg-m3-primary text-m3-on-primary flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    </span>
                  )}
                </div>
                <p className="text-[11px] opacity-85 mt-1 leading-relaxed">
                  Includes project setup, crew, rating, notes, and all General, Video, and Audio
                  technical specs.
                </p>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={detailMode === 'custom'}
                onClick={() => setDetailMode('custom')}
                className={`p-3.5 rounded-2xl text-left transition-colors cursor-pointer ${
                  detailMode === 'custom'
                    ? 'bg-m3-primary-container text-m3-on-primary-container'
                    : 'bg-m3-shell text-m3-on-surface hover:bg-m3-surface-container'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline text-xs">Custom selection</span>
                  {detailMode === 'custom' && (
                    <span className="w-5 h-5 rounded-full bg-m3-primary text-m3-on-primary flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    </span>
                  )}
                </div>
                <p className="text-[11px] opacity-85 mt-1 leading-relaxed">
                  Choose exactly which sections and metadata fields to include in the PDF.
                </p>
              </button>
            </div>

            {detailMode === 'custom' && (
              <div className="p-3.5 rounded-2xl bg-m3-shell space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SECTION_OPTIONS.map((opt) => {
                    const isChecked = sections[opt.key];
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        onClick={() => toggleSection(opt.key)}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                          isChecked
                            ? 'bg-m3-surface-container-high text-m3-on-surface'
                            : 'bg-m3-sheet/60 text-m3-on-surface-variant hover:bg-m3-surface-container'
                        }`}
                      >
                        {isChecked ? (
                          <CheckSquare
                            className="w-4 h-4 text-m3-primary shrink-0 mt-0.5"
                            strokeWidth={2}
                          />
                        ) : (
                          <Square
                            className="w-4 h-4 text-m3-on-surface-variant shrink-0 mt-0.5"
                            strokeWidth={2}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-m3-on-surface">{opt.label}</div>
                          <div className="text-[10px] text-m3-on-surface-variant leading-snug mt-0.5">
                            {opt.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {!hasAnySection && (
                  <p className="text-[11px] text-[#DC2626] dark:text-[#FCA5A5] pt-1">
                    Select at least one section to export.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Landscape A4 Format Notice */}
          <div className="px-4 py-3 rounded-2xl bg-m3-surface-container text-[11px] text-m3-on-surface-variant leading-relaxed">
            Formatted for <strong className="text-m3-on-surface">A4 Landscape</strong> with
            Klippio&apos;s typography (IBM Plex Sans &amp; IBM Plex Mono) and full support for
            Swedish characters (å, ä, ö). Choose <strong className="text-m3-on-surface">Save as PDF</strong>{' '}
            in the print dialog.
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-m3-shell shrink-0">
          <span className="text-xs text-m3-on-surface-variant tabular-nums">
            {effectiveSelectedIds.length}{' '}
            {effectiveSelectedIds.length === 1 ? 'clip' : 'clips'} · A4 Landscape
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-full bg-m3-surface-container text-xs font-bold text-m3-on-surface hover:bg-m3-surface-high transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canExport}
              onClick={handleExport}
              className="min-h-[40px] px-5 py-2 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-45 transition-opacity cursor-pointer"
            >
              <Printer className="w-4 h-4" strokeWidth={2} />
              <span>Save as PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

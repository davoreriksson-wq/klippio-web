import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Film,
  Info,
  Plus,
  Printer,
  Star,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  LOG_RATINGS,
  LOG_RATING_LABELS,
  type FilmLog,
  type FilmLogTech,
  type KlippioProject,
  type LogRating,
} from '../types/klippio';

interface FilmLogDetailViewProps {
  project: KlippioProject;
  log: FilmLog;
  suggestedPeople?: string[];
  onBackToProject: () => void;
  onUpdateLog: (updated: FilmLog) => void;
  onDeleteLog: (logId: string) => void;
  onOpenPdfExport: () => void;
}

function getActiveRatingStyle(rating: LogRating): string {
  switch (rating) {
    case 'usable':
      return 'bg-m3-secondary-container text-m3-on-secondary-container font-bold';
    case 'maybe':
      return 'bg-m3-tertiary-container text-m3-on-tertiary-container font-bold';
    case 'not_usable':
      return 'bg-[#DC2626]/20 text-[#DC2626] dark:text-[#FCA5A5] font-bold';
    default:
      return 'bg-m3-primary-container text-m3-on-primary-container font-bold';
  }
}

function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function FilmLogDetailView({
  project,
  log,
  suggestedPeople = [],
  onBackToProject,
  onUpdateLog,
  onDeleteLog,
  onOpenPdfExport,
}: FilmLogDetailViewProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [personInput, setPersonInput] = useState('');

  const patchLog = (patch: Partial<FilmLog>) => {
    onUpdateLog({
      ...log,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const patchTech = <K extends keyof FilmLogTech>(key: K, value: FilmLogTech[K]) => {
    patchLog({
      tech: {
        ...log.tech,
        [key]: value,
      },
    });
  };

  const addPeopleFromText = (raw: string) => {
    const candidates = raw
      .split(',')
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean);
    if (candidates.length === 0) return;

    const existingKeys = new Set(log.people.map((p) => p.toLowerCase()));
    const next = [...log.people];
    for (const name of candidates) {
      if (next.length >= 25) break;
      const key = name.toLowerCase();
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      next.push(name);
    }
    if (next.length !== log.people.length) {
      patchLog({ people: next });
    }
    setPersonInput('');
  };

  const removePerson = (nameToRemove: string) => {
    patchLog({ people: log.people.filter((p) => p !== nameToRemove) });
  };

  const remainingSuggestions = suggestedPeople.filter(
    (name) => !log.people.some((p) => p.toLowerCase() === name.toLowerCase()),
  );

  const techDateMatch = log.tech.recordedDate.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  const mediaInfoDate = techDateMatch ? techDateMatch[1] : '';

  const inputClass =
    'w-full min-w-0 px-3.5 py-2.5 text-xs sm:text-sm rounded-2xl bg-m3-sheet text-m3-on-surface placeholder:text-m3-on-surface-variant/55 focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-shadow';
  const labelClass = 'block text-[11px] font-medium text-m3-on-surface-variant mb-1';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-8 pb-24 space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToProject}
          className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 -ml-2 rounded-full bg-m3-surface-container hover:bg-m3-surface-container-high text-xs font-bold text-m3-on-surface transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={2} />
          <span className="truncate max-w-[200px] sm:max-w-[300px]">
            Back to {project.name}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPdfExport}
            className="min-h-[40px] px-4 py-2 rounded-full bg-m3-tertiary-container text-m3-on-tertiary-container text-xs font-bold inline-flex items-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>Export PDF</span>
          </button>

          {confirmDelete ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-m3-surface-container text-xs font-bold text-m3-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onDeleteLog(log.id)}
                className="min-h-[40px] px-4 py-2 rounded-full bg-[#DC2626] text-white text-xs font-bold cursor-pointer"
              >
                Delete log
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete film log"
              title="Delete film log"
              className="w-10 h-10 rounded-full flex items-center justify-center bg-m3-surface-container text-m3-on-surface-variant hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-m3-surface-container-high transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* Descriptive Title & Original Filename */}
      <section className="space-y-3">
        <div>
          <label htmlFor="log-title" className={labelClass}>
            Descriptive title
          </label>
          <input
            id="log-title"
            type="text"
            value={log.title}
            onChange={(e) => patchLog({ title: e.target.value })}
            placeholder="Give this clip a clear descriptive title..."
            className="w-full px-4 py-3 text-lg sm:text-2xl font-headline font-bold rounded-2xl bg-m3-surface-container text-m3-on-surface placeholder:text-m3-on-surface-variant/45 focus:outline-none focus:ring-2 focus:ring-m3-primary/40 transition-shadow"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
          <div>
            <label htmlFor="log-filename" className={labelClass}>
              Original filename
            </label>
            <input
              id="log-filename"
              type="text"
              value={log.filename}
              onChange={(e) => patchLog({ filename: e.target.value })}
              placeholder="e.g. A004_C012_20261227.MOV"
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono rounded-2xl bg-m3-surface-container text-m3-on-surface placeholder:text-m3-on-surface-variant/55 focus:outline-none focus:ring-2 focus:ring-m3-primary/35"
            />
          </div>
          <div className="text-[11px] font-mono text-m3-on-surface-variant px-2 pb-2">
            Source: {log.source === 'mediainfo' ? 'MediaInfo JSON' : 'Manual'}
          </div>
        </div>
      </section>

      {/* Date & People in Clip */}
      <section className="p-5 rounded-3xl bg-m3-surface-container grid grid-cols-1 md:grid-cols-[230px_1fr] gap-5 items-start">
        {/* Shoot / Clip Date */}
        <div className="space-y-2">
          <label
            htmlFor="log-clip-date"
            className="flex items-center gap-1.5 text-xs font-bold text-m3-on-surface"
          >
            <Calendar className="w-3.5 h-3.5 text-m3-primary shrink-0" strokeWidth={2} />
            <span>Date</span>
          </label>
          <input
            id="log-clip-date"
            type="date"
            value={log.clipDate}
            onChange={(e) => patchLog({ clipDate: e.target.value })}
            className={`${inputClass} font-mono tabular-nums`}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => patchLog({ clipDate: getTodayLocalIso() })}
              className="px-2.5 py-1 rounded-full bg-m3-surface-container-high hover:bg-m3-surface-container-highest text-[11px] font-bold text-m3-on-surface-variant hover:text-m3-on-surface transition-colors cursor-pointer"
            >
              Today
            </button>
            {mediaInfoDate && log.clipDate !== mediaInfoDate && (
              <button
                type="button"
                onClick={() => patchLog({ clipDate: mediaInfoDate })}
                className="px-2.5 py-1 rounded-full bg-m3-surface-container-high hover:bg-m3-surface-container-highest text-[11px] font-bold text-m3-on-surface-variant hover:text-m3-on-surface transition-colors cursor-pointer"
              >
                {mediaInfoDate}
              </button>
            )}
            {log.clipDate && (
              <button
                type="button"
                onClick={() => patchLog({ clipDate: '' })}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold text-m3-on-surface-variant hover:text-m3-on-surface transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* People Appearing in Clip */}
        <div className="space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="log-people-input"
              className="flex items-center gap-1.5 text-xs font-bold text-m3-on-surface"
            >
              <Users className="w-3.5 h-3.5 text-m3-secondary shrink-0" strokeWidth={2} />
              <span>People in clip</span>
            </label>
            {log.people.length > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-m3-on-surface-variant">
                {log.people.length}/25
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              id="log-people-input"
              type="text"
              maxLength={80}
              value={personInput}
              disabled={log.people.length >= 25}
              onChange={(e) => setPersonInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addPeopleFromText(personInput);
                }
              }}
              placeholder={
                log.people.length >= 25
                  ? 'Maximum 25 people reached'
                  : 'Add name (press Enter or separate with comma)...'
              }
              className={inputClass}
            />
            <button
              type="button"
              disabled={!personInput.trim() || log.people.length >= 25}
              onClick={() => addPeopleFromText(personInput)}
              className="min-h-[40px] px-3.5 py-2 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-45 transition-opacity shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>Add</span>
            </button>
          </div>

          {log.people.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {log.people.map((person) => (
                <span
                  key={person}
                  className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-xs font-bold"
                >
                  <span>{person}</span>
                  <button
                    type="button"
                    onClick={() => removePerson(person)}
                    aria-label={`Remove ${person}`}
                    className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" strokeWidth={2.5} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {remainingSuggestions.length > 0 && log.people.length < 25 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-m3-on-surface-variant mr-0.5">
                Quick add:
              </span>
              {remainingSuggestions.slice(0, 12).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => addPeopleFromText(name)}
                  className="px-2.5 py-1 rounded-full bg-m3-surface-container-high hover:bg-m3-primary-container hover:text-m3-on-primary-container text-[11px] font-bold text-m3-on-surface-variant inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" strokeWidth={2} />
                  <span>{name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Rating / Usability + Favorite */}
      <section className="space-y-2.5">
        <span className={labelClass}>Rating / Usability</span>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Clip rating">
          {LOG_RATINGS.map((r) => {
            const isActive = log.rating === r;
            return (
              <button
                key={r}
                type="button"
                aria-pressed={isActive}
                onClick={() => patchLog({ rating: r })}
                className={`min-h-[40px] px-4 py-2 text-xs rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? getActiveRatingStyle(r)
                    : 'bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high hover:text-m3-on-surface'
                }`}
              >
                {LOG_RATING_LABELS[r]}
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={log.favorite}
            onClick={() => patchLog({ favorite: !log.favorite })}
            className={`min-h-[40px] px-4 py-2 text-xs rounded-full inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              log.favorite
                ? 'bg-m3-tertiary-container text-m3-on-tertiary-container font-bold'
                : 'bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high hover:text-m3-on-surface'
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${log.favorite ? 'fill-current' : ''}`}
              strokeWidth={2}
            />
            <span>{log.favorite ? 'Favorite' : 'Mark favorite'}</span>
          </button>
        </div>
      </section>

      {/* Prominent Notes Field (Primary Focus) */}
      <section className="p-5 sm:p-6 rounded-3xl bg-m3-surface-container space-y-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="log-notes" className="text-sm font-bold text-m3-on-surface">
            Notes
          </label>
          <span className="text-[11px] text-m3-on-surface-variant">Auto-saved locally</span>
        </div>
        <textarea
          id="log-notes"
          rows={7}
          value={log.notes}
          onChange={(e) => patchLog({ notes: e.target.value })}
          placeholder="Write your director notes, best moments, timecode cues, audio remarks, or editing ideas..."
          className="w-full px-4 py-3.5 text-sm leading-relaxed rounded-2xl bg-m3-sheet text-m3-on-surface placeholder:text-m3-on-surface-variant/55 focus:outline-none focus:ring-2 focus:ring-m3-primary/40 resize-y min-h-[170px]"
        />
        <p className="text-[11px] text-m3-on-surface-variant/85 pt-0.5">
          AI kan göra misstag. Granska viktig information och ange inga känsliga personuppgifter.
        </p>
      </section>

      {/* Editable Technical Data (from MediaInfo: General, Video, Audio) */}
      <section className="space-y-4">
        <h2 className="font-editorial text-lg text-m3-on-surface">
          Technical specifications
        </h2>

        {/* General */}
        <div className="p-5 rounded-3xl bg-m3-surface-container space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-m3-on-surface">
            <Info className="w-4 h-4 text-m3-primary" strokeWidth={2} />
            <span>General</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="tech-format" className={labelClass}>
                Container / Format
              </label>
              <input
                id="tech-format"
                type="text"
                value={log.tech.format}
                onChange={(e) => patchTech('format', e.target.value)}
                placeholder="e.g. MPEG-4 (QuickTime)"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="tech-duration" className={labelClass}>
                Duration
              </label>
              <input
                id="tech-duration"
                type="text"
                value={log.tech.duration}
                onChange={(e) => patchTech('duration', e.target.value)}
                placeholder="e.g. 01:24"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="tech-filesize" className={labelClass}>
                File size
              </label>
              <input
                id="tech-filesize"
                type="text"
                value={log.tech.fileSize}
                onChange={(e) => patchTech('fileSize', e.target.value)}
                placeholder="e.g. 428.5 MB"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="tech-overall-bitrate" className={labelClass}>
                Overall bitrate
              </label>
              <input
                id="tech-overall-bitrate"
                type="text"
                value={log.tech.overallBitrate}
                onChange={(e) => patchTech('overallBitrate', e.target.value)}
                placeholder="e.g. 42.6 Mb/s"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="tech-date" className={labelClass}>
                Recorded / Encoded date
              </label>
              <input
                id="tech-date"
                type="text"
                value={log.tech.recordedDate}
                onChange={(e) => patchTech('recordedDate', e.target.value)}
                placeholder="e.g. 2026-12-27 14:32:00"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>
        </div>

        {/* Video */}
        <div className="p-5 rounded-3xl bg-m3-surface-container space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-m3-on-surface">
            <Film className="w-4 h-4 text-m3-secondary" strokeWidth={2} />
            <span>Video</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="tech-resolution" className={labelClass}>
                Resolution
              </label>
              <input
                id="tech-resolution"
                type="text"
                value={log.tech.resolution}
                onChange={(e) => patchTech('resolution', e.target.value)}
                placeholder="e.g. 3840×2160"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="tech-fps" className={labelClass}>
                Frame rate (FPS)
              </label>
              <input
                id="tech-fps"
                type="text"
                value={log.tech.fps}
                onChange={(e) => patchTech('fps', e.target.value)}
                placeholder="e.g. 25 fps"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="tech-vcodec" className={labelClass}>
                Video codec
              </label>
              <input
                id="tech-vcodec"
                type="text"
                value={log.tech.videoCodec}
                onChange={(e) => patchTech('videoCodec', e.target.value)}
                placeholder="e.g. HEVC / ProRes 422 HQ"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="tech-vbitrate" className={labelClass}>
                Video bitrate
              </label>
              <input
                id="tech-vbitrate"
                type="text"
                value={log.tech.videoBitrate}
                onChange={(e) => patchTech('videoBitrate', e.target.value)}
                placeholder="e.g. 38.4 Mb/s"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="tech-bitdepth" className={labelClass}>
                Bit depth
              </label>
              <input
                id="tech-bitdepth"
                type="text"
                value={log.tech.bitDepth}
                onChange={(e) => patchTech('bitDepth', e.target.value)}
                placeholder="e.g. 10-bit"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="tech-aspect" className={labelClass}>
                Aspect ratio
              </label>
              <input
                id="tech-aspect"
                type="text"
                value={log.tech.aspectRatio}
                onChange={(e) => patchTech('aspectRatio', e.target.value)}
                placeholder="e.g. 16:9"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="tech-color" className={labelClass}>
                Color profile / Chroma subsampling
              </label>
              <input
                id="tech-color"
                type="text"
                value={log.tech.colorProfile}
                onChange={(e) => patchTech('colorProfile', e.target.value)}
                placeholder="e.g. BT.709 · 4:2:2 / S-Log3"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Audio */}
        <div className="p-5 rounded-3xl bg-m3-surface-container space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-m3-on-surface">
            <Volume2 className="w-4 h-4 text-m3-tertiary" strokeWidth={2} />
            <span>Audio</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="tech-acodec" className={labelClass}>
                Audio codec
              </label>
              <input
                id="tech-acodec"
                type="text"
                value={log.tech.audioCodec}
                onChange={(e) => patchTech('audioCodec', e.target.value)}
                placeholder="e.g. PCM / AAC LC"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="tech-achannels" className={labelClass}>
                Channels
              </label>
              <input
                id="tech-achannels"
                type="text"
                value={log.tech.audioChannels}
                onChange={(e) => patchTech('audioChannels', e.target.value)}
                placeholder="e.g. 2 ch (Stereo)"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="tech-samplerate" className={labelClass}>
                Sample rate
              </label>
              <input
                id="tech-samplerate"
                type="text"
                value={log.tech.sampleRate}
                onChange={(e) => patchTech('sampleRate', e.target.value)}
                placeholder="e.g. 48 kHz"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="tech-abitrate" className={labelClass}>
                Audio bitrate
              </label>
              <input
                id="tech-abitrate"
                type="text"
                value={log.tech.audioBitrate}
                onChange={(e) => patchTech('audioBitrate', e.target.value)}
                placeholder="e.g. 1 536 kb/s"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="tech-abitdepth" className={labelClass}>
                Audio bit depth
              </label>
              <input
                id="tech-abitdepth"
                type="text"
                value={log.tech.audioBitDepth}
                onChange={(e) => patchTech('audioBitDepth', e.target.value)}
                placeholder="e.g. 24-bit"
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

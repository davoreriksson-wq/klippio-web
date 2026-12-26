import { useMemo } from 'react';
import { ArrowRight, Star } from 'lucide-react';
import {
  RATING_LABELS,
  formatSecondsToDuration,
  formatSwedishDateFull,
  parseDurationToSeconds,
  type FilmClip,
} from '../types/clip';

interface TimelineViewProps {
  projectName: string | null;
  clips: FilmClip[];
  selectedClipId: string | null;
  onSelectClip: (clip: FilmClip) => void;
  onFilterByDate: (date: string) => void;
}

interface DaySummary {
  date: string;
  clips: FilmClip[];
  totalSeconds: number;
  cameras: string[];
  locations: string[];
  selectCount: number;
}

export function TimelineView({
  projectName,
  clips,
  selectedClipId,
  onSelectClip,
  onFilterByDate,
}: TimelineViewProps) {
  const days = useMemo<DaySummary[]>(() => {
    const map = new Map<string, FilmClip[]>();
    for (const clip of clips) {
      const key = clip.shootDate || 'Unknown date';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(clip);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, dayClips]) => {
        const sorted = [...dayClips].sort((a, b) =>
          (a.shootTime || '').localeCompare(b.shootTime || ''),
        );
        const totalSeconds = sorted.reduce(
          (acc, c) => acc + parseDurationToSeconds(c.duration),
          0,
        );
        const cameras = Array.from(new Set(sorted.map((c) => c.camera).filter(Boolean)));
        const locations = Array.from(new Set(sorted.map((c) => c.location).filter(Boolean)));
        const selectCount = sorted.filter((c) => c.rating === 'select' || c.favorite).length;
        return { date, clips: sorted, totalSeconds, cameras, locations, selectCount };
      });
  }, [clips]);

  if (days.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center">
        <p className="font-editorial text-xl text-m3-on-surface">
          No shoot days to display
        </p>
        <p className="text-sm text-m3-on-surface-variant mt-2">
          Adjust your filters or log a new clip to start building your timeline.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 sm:px-8 py-7 space-y-8">
      <div>
        <h1 className="font-editorial text-2xl font-medium text-m3-on-surface">
          {projectName ? `${projectName} — Timeline` : 'Shoot Timeline'}
        </h1>
        <p className="text-sm text-m3-on-surface-variant mt-1">
          Chronological overview of shoot days, cameras used, and selected takes.
        </p>
      </div>

      <div className="space-y-6 pb-20">
        {days.map((day) => (
          <section
            key={day.date}
            className="bg-m3-surface-container rounded-3xl p-5 sm:p-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full bg-m3-tertiary shrink-0"
                  />
                  <h2 className="font-editorial text-xl text-m3-on-surface">
                    {formatSwedishDateFull(day.date)}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-m3-on-surface-variant mt-1.5 pl-5">
                  <span className="font-mono tabular-nums">
                    {day.clips.length} {day.clips.length === 1 ? 'clip' : 'clips'}
                  </span>
                  {day.totalSeconds > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatSecondsToDuration(day.totalSeconds)}
                      </span>
                    </>
                  )}
                  {day.selectCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-m3-tertiary font-medium">
                        {day.selectCount} {day.selectCount === 1 ? 'select' : 'selects'}
                      </span>
                    </>
                  )}
                  {day.cameras.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{day.cameras.join(', ')}</span>
                    </>
                  )}
                  {day.locations.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{day.locations.join(', ')}</span>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onFilterByDate(day.date)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-m3-tertiary-container text-m3-on-tertiary-container hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open day</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>

            <div className="space-y-1">
              {day.clips.map((clip) => {
                const isSelected = clip.id === selectedClipId;
                return (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => onSelectClip(clip)}
                    className={`w-full py-3 px-3.5 rounded-2xl flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-m3-primary-container/70 text-m3-on-primary-container'
                        : 'hover:bg-m3-surface-container-high'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs tabular-nums text-m3-secondary w-11 shrink-0">
                        {clip.shootTime || '—:—'}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-m3-on-surface truncate">
                            {clip.title}
                          </span>
                          {clip.favorite && (
                            <Star
                              className="w-3.5 h-3.5 text-m3-tertiary fill-current shrink-0"
                              strokeWidth={2}
                            />
                          )}
                        </div>
                        <p className="text-xs text-m3-on-surface-variant truncate mt-0.5">
                          <span className="font-mono">{clip.filename}</span>
                          {clip.scene && ` · ${clip.scene}`}
                          {clip.take && ` · ${clip.take}`}
                          {` · ${RATING_LABELS[clip.rating]}`}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-m3-on-surface-variant shrink-0">
                      {clip.duration || ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

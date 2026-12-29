import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Calendar,
  FileText,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Users,
  X,
} from 'lucide-react';
import { LOG_RATINGS, LOG_RATING_LABELS, type FilmLog, type LogRating } from '../types/klippio';
import {
  CLIP_SORT_OPTIONS,
  countAdvancedFilters,
  createDefaultClipFilter,
  extractFilterFacets,
  hasAnyActiveFilter,
  type ClipFilterState,
  type ClipSortKey,
  type SearchScope,
} from '../lib/logFilterSort';

interface ClipFilterBarProps {
  logs: FilmLog[];
  filter: ClipFilterState;
  onChangeFilter: (next: ClipFilterState) => void;
  sortBy: ClipSortKey;
  onChangeSortBy: (next: ClipSortKey) => void;
  compact?: boolean;
  rightSlot?: React.ReactNode;
  resultCount?: number;
}

const SEARCH_SCOPES: Array<{ id: SearchScope; label: string }> = [
  { id: 'all', label: 'Everywhere' },
  { id: 'title_filename', label: 'Title & file' },
  { id: 'people', label: 'People' },
  { id: 'notes', label: 'Notes' },
  { id: 'tech', label: 'Tech specs' },
];

export function ClipFilterBar({
  logs,
  filter,
  onChangeFilter,
  sortBy,
  onChangeSortBy,
  compact = false,
  rightSlot,
  resultCount,
}: ClipFilterBarProps) {
  const advancedCount = countAdvancedFilters(filter);
  const [advancedOpen, setAdvancedOpen] = useState(advancedCount > 0);

  const facets = useMemo(() => extractFilterFacets(logs), [logs]);
  const anyActive = hasAnyActiveFilter(filter);

  const patchFilter = (patch: Partial<ClipFilterState>) => {
    onChangeFilter({ ...filter, ...patch });
  };

  const toggleRating = (rating: LogRating) => {
    const exists = filter.ratings.includes(rating);
    const nextRatings = exists
      ? filter.ratings.filter((r) => r !== rating)
      : [...filter.ratings, rating];
    patchFilter({ ratings: nextRatings });
  };

  const togglePerson = (person: string) => {
    const key = person.toLowerCase();
    const exists = filter.selectedPeople.some((p) => p.toLowerCase() === key);
    const nextPeople = exists
      ? filter.selectedPeople.filter((p) => p.toLowerCase() !== key)
      : [...filter.selectedPeople, person];
    patchFilter({ selectedPeople: nextPeople });
  };

  const handleReset = () => {
    onChangeFilter(createDefaultClipFilter());
  };

  const selectClass =
    'w-full min-w-0 h-9 px-3 text-xs rounded-2xl bg-m3-sheet text-m3-on-surface focus:outline-none focus:ring-2 focus:ring-m3-primary/35 cursor-pointer';

  const exactSelectedDate =
    filter.dateFrom && filter.dateFrom === filter.dateTo ? filter.dateFrom : '';

  const hasTechFacets =
    facets.resolutions.length > 0 ||
    facets.fpsList.length > 0 ||
    facets.videoCodecs.length > 0 ||
    facets.colorProfiles.length > 0 ||
    facets.audioChannelsList.length > 0;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      {/* Search Input + Advanced Filter Toggle + Sort Selector */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-m3-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={2}
          />
          <input
            type="text"
            value={filter.query}
            onChange={(e) => patchFilter({ query: e.target.value })}
            placeholder={
              filter.searchIn === 'people'
                ? 'Search by person name...'
                : filter.searchIn === 'notes'
                  ? 'Search inside clip notes...'
                  : filter.searchIn === 'tech'
                    ? 'Search codec, resolution, fps, audio...'
                    : filter.searchIn === 'title_filename'
                      ? 'Search title or filename...'
                      : `Search ${logs.length} ${logs.length === 1 ? 'clip' : 'clips'} by title, person, date, notes...`
            }
            aria-label="Search film logs"
            className={`w-full pl-10 pr-9 rounded-full bg-m3-search text-m3-on-surface placeholder:text-m3-on-surface-variant/75 focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-all ${
              compact ? 'h-10 text-xs' : 'h-11 text-sm'
            }`}
          />
          {filter.query && (
            <button
              type="button"
              onClick={() => patchFilter({ query: '' })}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-m3-on-surface-variant hover:bg-m3-surface-container-high cursor-pointer"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Advanced Filters Toggle */}
          <button
            type="button"
            aria-expanded={advancedOpen}
            onClick={() => setAdvancedOpen((prev) => !prev)}
            className={`px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              compact ? 'min-h-[38px]' : 'min-h-[42px]'
            } ${
              advancedOpen || advancedCount > 0
                ? 'bg-m3-primary-container text-m3-on-primary-container'
                : 'bg-m3-surface-container text-m3-on-surface hover:bg-m3-surface-container-high'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
            <span>Filters</span>
            {advancedCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-m3-primary text-m3-on-primary text-[10px] leading-none tabular-nums">
                {advancedCount}
              </span>
            )}
          </button>

          {/* Simple Sort Selector */}
          <div className="relative inline-flex items-center">
            <ArrowUpDown
              className="w-3.5 h-3.5 text-m3-on-surface-variant absolute left-3 pointer-events-none"
              strokeWidth={2}
            />
            <select
              value={sortBy}
              onChange={(e) => onChangeSortBy(e.target.value as ClipSortKey)}
              aria-label="Sort clips"
              className={`pl-8 pr-7 rounded-full bg-m3-surface-container hover:bg-m3-surface-container-high text-xs font-bold text-m3-on-surface focus:outline-none focus:ring-2 focus:ring-m3-primary/35 transition-colors cursor-pointer appearance-none ${
                compact ? 'h-[38px]' : 'h-[42px]'
              }`}
            >
              {CLIP_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 text-[10px] text-m3-on-surface-variant"
            >
              ▾
            </span>
          </div>
        </div>
      </div>

      {/* Quick Multi-Select Rating + Favorite + Active Date/People Chips Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Quick rating filters"
        >
          <button
            type="button"
            aria-pressed={filter.ratings.length === 0}
            onClick={() => patchFilter({ ratings: [] })}
            className={`min-h-[32px] px-3 py-1 text-xs font-bold rounded-full transition-colors cursor-pointer ${
              filter.ratings.length === 0
                ? 'bg-m3-primary-container text-m3-on-primary-container'
                : 'bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high'
            }`}
          >
            All ({logs.length})
          </button>

          {LOG_RATINGS.map((r) => {
            const count = logs.filter((l) => l.rating === r).length;
            const isSelected = filter.ratings.includes(r);
            if (count === 0 && !isSelected) return null;
            return (
              <button
                key={r}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleRating(r)}
                className={`min-h-[32px] px-3 py-1 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-m3-primary-container text-m3-on-primary-container'
                    : 'bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high'
                }`}
              >
                {LOG_RATING_LABELS[r]} ({count})
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={filter.favoritesOnly}
            onClick={() => patchFilter({ favoritesOnly: !filter.favoritesOnly })}
            className={`min-h-[32px] px-3 py-1 text-xs font-bold rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              filter.favoritesOnly
                ? 'bg-m3-tertiary-container text-m3-on-tertiary-container'
                : 'bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high'
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${filter.favoritesOnly ? 'fill-current' : ''}`}
              strokeWidth={2}
            />
            <span>Favorites</span>
          </button>

          {/* Active Date & People quick-remove pills when panel is collapsed */}
          {!advancedOpen && (filter.dateFrom || filter.dateTo) && (
            <button
              type="button"
              onClick={() => patchFilter({ dateFrom: '', dateTo: '' })}
              className="min-h-[32px] px-3 py-1 text-xs font-bold rounded-full bg-m3-secondary-container text-m3-on-secondary-container inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Calendar className="w-3 h-3" strokeWidth={2} />
              <span className="font-mono">
                {exactSelectedDate
                  ? exactSelectedDate
                  : `${filter.dateFrom || '…'} – ${filter.dateTo || '…'}`}
              </span>
              <X className="w-3 h-3" strokeWidth={2.5} />
            </button>
          )}

          {!advancedOpen &&
            filter.selectedPeople.map((person) => (
              <button
                key={person}
                type="button"
                onClick={() => togglePerson(person)}
                className="min-h-[32px] px-3 py-1 text-xs font-bold rounded-full bg-m3-secondary-container text-m3-on-secondary-container inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Users className="w-3 h-3" strokeWidth={2} />
                <span>{person}</span>
                <X className="w-3 h-3" strokeWidth={2.5} />
              </button>
            ))}

          {anyActive && (
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[32px] px-2.5 py-1 text-xs font-bold rounded-full text-m3-primary hover:bg-m3-surface-container inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={2} />
              <span>Reset</span>
            </button>
          )}
        </div>

        {(rightSlot || typeof resultCount === 'number') && (
          <div className="flex items-center gap-3 shrink-0">
            {typeof resultCount === 'number' && (
              <span className="text-xs font-mono tabular-nums text-m3-on-surface-variant">
                {resultCount} shown
              </span>
            )}
            {rightSlot}
          </div>
        )}
      </div>

      {/* Expandable Advanced Search, Date, People & Technical Filter Panel */}
      {advancedOpen && (
        <div
          className={`rounded-2xl bg-m3-surface-container space-y-4 ${
            compact ? 'p-3.5' : 'p-4 sm:p-5'
          }`}
        >
          {/* Row 1: Search Scope + Content Toggles + Source */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-m3-on-surface-variant mr-1">
                Search in:
              </span>
              {SEARCH_SCOPES.map((scope) => {
                const active = filter.searchIn === scope.id;
                return (
                  <button
                    key={scope.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => patchFilter({ searchIn: scope.id })}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                        : 'bg-m3-surface-container-high text-m3-on-surface-variant hover:text-m3-on-surface'
                    }`}
                  >
                    {scope.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={filter.hasNotesOnly}
                onClick={() => patchFilter({ hasNotesOnly: !filter.hasNotesOnly })}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  filter.hasNotesOnly
                    ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                    : 'bg-m3-surface-container-high text-m3-on-surface-variant hover:text-m3-on-surface'
                }`}
              >
                <FileText className="w-3 h-3" strokeWidth={2} />
                <span>Has notes</span>
              </button>

              <select
                value={filter.source}
                onChange={(e) =>
                  patchFilter({ source: e.target.value as 'all' | 'mediainfo' | 'manual' })
                }
                aria-label="Filter by source"
                className="h-7 px-2.5 text-[11px] font-bold rounded-full bg-m3-surface-container-high text-m3-on-surface focus:outline-none focus:ring-2 focus:ring-m3-primary/35 cursor-pointer"
              >
                <option value="all">Source: All</option>
                <option value="mediainfo">Source: MediaInfo JSON</option>
                <option value="manual">Source: Manual</option>
              </select>
            </div>
          </div>

          {/* Row 2: Date & People Filters */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-2 border-t border-m3-outline-variant/35">
            {/* Date Filter (Exact date shortcut + From/To range) */}
            <div className={facets.peopleList.length > 0 ? 'lg:col-span-6 space-y-2' : 'lg:col-span-12 space-y-2'}>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-m3-on-surface">
                  <Calendar className="w-3.5 h-3.5 text-m3-primary" strokeWidth={2} />
                  <span>Date</span>
                </span>
                {(filter.dateFrom || filter.dateTo) && (
                  <button
                    type="button"
                    onClick={() => patchFilter({ dateFrom: '', dateTo: '' })}
                    className="text-[11px] font-bold text-m3-primary hover:underline cursor-pointer"
                  >
                    Clear date
                  </button>
                )}
              </div>

              <div
                className={`grid gap-2 ${
                  facets.datesList.length > 0
                    ? 'grid-cols-1 sm:grid-cols-3'
                    : 'grid-cols-2'
                }`}
              >
                {facets.datesList.length > 0 && (
                  <div>
                    <label className="block text-[10px] font-medium text-m3-on-surface-variant mb-1">
                      Specific date
                    </label>
                    <select
                      value={exactSelectedDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        patchFilter({ dateFrom: val, dateTo: val });
                      }}
                      aria-label="Filter by specific date"
                      className={`${selectClass} font-mono`}
                    >
                      <option value="">Any date</option>
                      {facets.datesList.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-[10px] font-medium text-m3-on-surface-variant mb-1">
                    From date
                  </label>
                  <input
                    type="date"
                    value={filter.dateFrom}
                    onChange={(e) => patchFilter({ dateFrom: e.target.value })}
                    aria-label="Filter from date"
                    className={`${selectClass} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-m3-on-surface-variant mb-1">
                    To date
                  </label>
                  <input
                    type="date"
                    value={filter.dateTo}
                    onChange={(e) => patchFilter({ dateTo: e.target.value })}
                    aria-label="Filter to date"
                    className={`${selectClass} font-mono`}
                  />
                </div>
              </div>
            </div>

            {/* People Multi-Select Chips */}
            {facets.peopleList.length > 0 && (
              <div className="lg:col-span-6 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-m3-on-surface">
                    <Users className="w-3.5 h-3.5 text-m3-secondary" strokeWidth={2} />
                    <span>People in clip</span>
                  </span>
                  {filter.selectedPeople.length > 0 && (
                    <button
                      type="button"
                      onClick={() => patchFilter({ selectedPeople: [] })}
                      className="text-[11px] font-bold text-m3-primary hover:underline cursor-pointer"
                    >
                      Clear people
                    </button>
                  )}
                </div>

                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="Filter by people"
                >
                  {facets.peopleList.map((person) => {
                    const key = person.toLowerCase();
                    const isSelected = filter.selectedPeople.some((p) => p.toLowerCase() === key);
                    const count = logs.filter((l) =>
                      l.people.some((p) => p.trim().toLowerCase() === key),
                    ).length;
                    return (
                      <button
                        key={person}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => togglePerson(person)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                            : 'bg-m3-sheet text-m3-on-surface-variant hover:text-m3-on-surface hover:bg-m3-surface-container-high'
                        }`}
                      >
                        {person} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Row 3: Technical Facets (dynamically populated from clips in this project) */}
          {hasTechFacets && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-t border-m3-outline-variant/35">
              {facets.resolutions.length > 0 && (
                <div>
                  <label className="block text-[10px] font-medium text-m3-on-surface-variant mb-1">
                    Resolution
                  </label>
                  <select
                    value={filter.resolution}
                    onChange={(e) => patchFilter({ resolution: e.target.value })}
                    className={selectClass}
                  >
                    <option value="all">Any resolution</option>
                    {facets.resolutions.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {facets.fpsList.length > 0 && (
                <div>
                  <label className="block text-[10px] font-medium text-m3-on-surface-variant mb-1">
                    Frame rate (FPS)
                  </label>
                  <select
                    value={filter.fps}
                    onChange={(e) => patchFilter({ fps: e.target.value })}
                    className={selectClass}
                  >
                    <option value="all">Any FPS</option>
                    {facets.fpsList.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {facets.videoCodecs.length > 0 && (
                <div>
                  <label className="block text-[10px] font-medium text-m3-on-surface-variant mb-1">
                    Video codec
                  </label>
                  <select
                    value={filter.videoCodec}
                    onChange={(e) => patchFilter({ videoCodec: e.target.value })}
                    className={selectClass}
                  >
                    <option value="all">Any codec</option>
                    {facets.videoCodecs.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {facets.colorProfiles.length > 0 && (
                <div>
                  <label className="block text-[10px] font-medium text-m3-on-surface-variant mb-1">
                    Color profile
                  </label>
                  <select
                    value={filter.colorProfile}
                    onChange={(e) => patchFilter({ colorProfile: e.target.value })}
                    className={selectClass}
                  >
                    <option value="all">Any color</option>
                    {facets.colorProfiles.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {facets.audioChannelsList.length > 0 && (
                <div>
                  <label className="block text-[10px] font-medium text-m3-on-surface-variant mb-1">
                    Audio channels
                  </label>
                  <select
                    value={filter.audioChannels}
                    onChange={(e) => patchFilter({ audioChannels: e.target.value })}
                    className={selectClass}
                  >
                    <option value="all">Any audio</option>
                    {facets.audioChannelsList.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

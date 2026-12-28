import { LOG_RATING_LABELS, type FilmLog, type LogRating } from '../types/klippio';

export type SearchScope = 'all' | 'title_filename' | 'notes' | 'tech';

export type ClipSortKey =
  | 'newest'
  | 'oldest'
  | 'title_asc'
  | 'title_desc'
  | 'filename_asc'
  | 'rating'
  | 'duration_desc'
  | 'duration_asc'
  | 'recorded_desc';

export const CLIP_SORT_OPTIONS: Array<{ value: ClipSortKey; label: string }> = [
  { value: 'newest', label: 'Newest added' },
  { value: 'oldest', label: 'Oldest added' },
  { value: 'title_asc', label: 'Title A–Ö' },
  { value: 'title_desc', label: 'Title Ö–A' },
  { value: 'filename_asc', label: 'Filename A–Ö' },
  { value: 'rating', label: 'Rating (Best first)' },
  { value: 'duration_desc', label: 'Duration (Longest)' },
  { value: 'duration_asc', label: 'Duration (Shortest)' },
  { value: 'recorded_desc', label: 'Recorded date' },
];

export interface ClipFilterState {
  query: string;
  searchIn: SearchScope;
  ratings: LogRating[];
  favoritesOnly: boolean;
  hasNotesOnly: boolean;
  source: 'all' | 'mediainfo' | 'manual';
  resolution: string;
  fps: string;
  videoCodec: string;
  colorProfile: string;
  audioChannels: string;
}

export interface ClipFilterFacets {
  resolutions: string[];
  fpsList: string[];
  videoCodecs: string[];
  colorProfiles: string[];
  audioChannelsList: string[];
}

export function createDefaultClipFilter(): ClipFilterState {
  return {
    query: '',
    searchIn: 'all',
    ratings: [],
    favoritesOnly: false,
    hasNotesOnly: false,
    source: 'all',
    resolution: 'all',
    fps: 'all',
    videoCodec: 'all',
    colorProfile: 'all',
    audioChannels: 'all',
  };
}

export function countAdvancedFilters(filter: ClipFilterState): number {
  let count = 0;
  if (filter.searchIn !== 'all') count += 1;
  if (filter.hasNotesOnly) count += 1;
  if (filter.source !== 'all') count += 1;
  if (filter.resolution !== 'all') count += 1;
  if (filter.fps !== 'all') count += 1;
  if (filter.videoCodec !== 'all') count += 1;
  if (filter.colorProfile !== 'all') count += 1;
  if (filter.audioChannels !== 'all') count += 1;
  return count;
}

export function hasAnyActiveFilter(filter: ClipFilterState): boolean {
  return (
    filter.query.trim().length > 0 ||
    filter.ratings.length > 0 ||
    filter.favoritesOnly ||
    countAdvancedFilters(filter) > 0
  );
}

export function extractFilterFacets(logs: FilmLog[]): ClipFilterFacets {
  const resolutions = new Set<string>();
  const fpsList = new Set<string>();
  const videoCodecs = new Set<string>();
  const colorProfiles = new Set<string>();
  const audioChannelsList = new Set<string>();

  for (const log of logs) {
    if (log.tech.resolution.trim()) resolutions.add(log.tech.resolution.trim());
    if (log.tech.fps.trim()) fpsList.add(log.tech.fps.trim());
    if (log.tech.videoCodec.trim()) videoCodecs.add(log.tech.videoCodec.trim());
    if (log.tech.colorProfile.trim()) colorProfiles.add(log.tech.colorProfile.trim());
    if (log.tech.audioChannels.trim()) audioChannelsList.add(log.tech.audioChannels.trim());
  }

  const naturalSort = (a: string, b: string) =>
    a.localeCompare(b, 'sv', { numeric: true, sensitivity: 'base' });

  return {
    resolutions: Array.from(resolutions).sort(naturalSort),
    fpsList: Array.from(fpsList).sort(naturalSort),
    videoCodecs: Array.from(videoCodecs).sort(naturalSort),
    colorProfiles: Array.from(colorProfiles).sort(naturalSort),
    audioChannelsList: Array.from(audioChannelsList).sort(naturalSort),
  };
}

export function parseDurationSeconds(raw: string): number {
  const s = raw.trim().toLowerCase();
  if (!s) return 0;

  // HH:MM:SS or MM:SS (with optional fractional seconds)
  if (s.includes(':')) {
    const parts = s.split(':').map((p) => Number.parseFloat(p));
    if (parts.every((n) => Number.isFinite(n))) {
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
      if (parts.length === 2) return parts[0] * 60 + parts[1];
    }
  }

  // Human strings like "1h 2m 15s", "2 min 30 s", "14.5 s"
  let total = 0;
  let matched = false;
  const hMatch = s.match(/(\d+(?:\.\d+)?)\s*h/);
  const mMatch = s.match(/(\d+(?:\.\d+)?)\s*m(?:in)?(?![a-z])/);
  const sMatch = s.match(/(\d+(?:\.\d+)?)\s*s(?:ec)?(?![a-z])/);
  if (hMatch) {
    total += Number.parseFloat(hMatch[1]) * 3600;
    matched = true;
  }
  if (mMatch) {
    total += Number.parseFloat(mMatch[1]) * 60;
    matched = true;
  }
  if (sMatch) {
    total += Number.parseFloat(sMatch[1]);
    matched = true;
  }
  if (matched) return total;

  const plain = Number.parseFloat(s);
  return Number.isFinite(plain) ? plain : 0;
}

const RATING_SORT_ORDER: Record<LogRating, number> = {
  usable: 0,
  maybe: 1,
  unrated: 2,
  not_usable: 3,
};

function buildSearchHaystack(log: FilmLog, scope: SearchScope): string {
  switch (scope) {
    case 'title_filename':
      return `${log.title} ${log.filename}`.toLowerCase();
    case 'notes':
      return log.notes.toLowerCase();
    case 'tech':
      return Object.values(log.tech).join(' ').toLowerCase();
    default:
      return [
        log.title,
        log.filename,
        log.notes,
        LOG_RATING_LABELS[log.rating],
        log.source,
        ...Object.values(log.tech),
      ]
        .join(' ')
        .toLowerCase();
  }
}

export function filterLogs(logs: FilmLog[], filter: ClipFilterState): FilmLog[] {
  const tokens = filter.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return logs.filter((log) => {
    if (filter.ratings.length > 0 && !filter.ratings.includes(log.rating)) {
      return false;
    }
    if (filter.favoritesOnly && !log.favorite) {
      return false;
    }
    if (filter.hasNotesOnly && !log.notes.trim()) {
      return false;
    }
    if (filter.source !== 'all' && log.source !== filter.source) {
      return false;
    }
    if (filter.resolution !== 'all' && log.tech.resolution.trim() !== filter.resolution) {
      return false;
    }
    if (filter.fps !== 'all' && log.tech.fps.trim() !== filter.fps) {
      return false;
    }
    if (filter.videoCodec !== 'all' && log.tech.videoCodec.trim() !== filter.videoCodec) {
      return false;
    }
    if (filter.colorProfile !== 'all' && log.tech.colorProfile.trim() !== filter.colorProfile) {
      return false;
    }
    if (filter.audioChannels !== 'all' && log.tech.audioChannels.trim() !== filter.audioChannels) {
      return false;
    }

    if (tokens.length > 0) {
      const haystack = buildSearchHaystack(log, filter.searchIn);
      for (const token of tokens) {
        if (!haystack.includes(token)) return false;
      }
    }

    return true;
  });
}

export function sortLogs(logs: FilmLog[], sortBy: ClipSortKey): FilmLog[] {
  const copy = [...logs];
  const displayName = (l: FilmLog) => (l.title.trim() || l.filename.trim() || '').toLowerCase();

  copy.sort((a, b) => {
    switch (sortBy) {
      case 'oldest':
        return a.createdAt.localeCompare(b.createdAt);
      case 'title_asc':
        return displayName(a).localeCompare(displayName(b), 'sv', {
          numeric: true,
          sensitivity: 'base',
        });
      case 'title_desc':
        return displayName(b).localeCompare(displayName(a), 'sv', {
          numeric: true,
          sensitivity: 'base',
        });
      case 'filename_asc':
        return (a.filename.trim() || displayName(a)).localeCompare(
          b.filename.trim() || displayName(b),
          'sv',
          { numeric: true, sensitivity: 'base' },
        );
      case 'rating': {
        const diff = RATING_SORT_ORDER[a.rating] - RATING_SORT_ORDER[b.rating];
        if (diff !== 0) return diff;
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      }
      case 'duration_desc': {
        const diff = parseDurationSeconds(b.tech.duration) - parseDurationSeconds(a.tech.duration);
        return diff !== 0 ? diff : b.createdAt.localeCompare(a.createdAt);
      }
      case 'duration_asc': {
        const secA = parseDurationSeconds(a.tech.duration);
        const secB = parseDurationSeconds(b.tech.duration);
        if (secA === 0 && secB === 0) return b.createdAt.localeCompare(a.createdAt);
        if (secA === 0) return 1;
        if (secB === 0) return -1;
        return secA - secB;
      }
      case 'recorded_desc': {
        const dateA = a.tech.recordedDate.trim();
        const dateB = b.tech.recordedDate.trim();
        if (dateA && dateB && dateA !== dateB) return dateB.localeCompare(dateA);
        if (dateA && !dateB) return -1;
        if (!dateA && dateB) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      }
      case 'newest':
      default:
        return b.createdAt.localeCompare(a.createdAt);
    }
  });

  return copy;
}

export function filterAndSortLogs(
  logs: FilmLog[],
  filter: ClipFilterState,
  sortBy: ClipSortKey,
): FilmLog[] {
  return sortLogs(filterLogs(logs, filter), sortBy);
}

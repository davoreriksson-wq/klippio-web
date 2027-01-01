import {
  createEmptyFilmLogTech,
  createEmptyGeneralTech,
  createUid,
  type FilmLog,
  type KlippioProject,
  type LogRating,
} from '../types/klippio';

const PROJECTS_KEY = 'klippio_projects_v2';
const LOGS_KEY = 'klippio_logs_v2';

// Legacy v1 keys for gentle one-time migration if user already created local data
const LEGACY_PROJECTS_KEY = 'klippio_local_projects_v1';
const LEGACY_CLIPS_KEY = 'klippio_local_clips_v1';

function mapLegacyRating(rating: unknown): LogRating {
  if (rating === 'select' || rating === 'usable') return 'usable';
  if (rating === 'broll' || rating === 'archive') return 'maybe';
  if (rating === 'reject') return 'not_usable';
  return 'unrated';
}

function normalizeProject(raw: unknown): KlippioProject | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.trim() ? r.id : createUid('proj');
  const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim() : 'Untitled project';
  const now = new Date().toISOString();

  const roles = Array.isArray(r.roles)
    ? r.roles
        .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
        .map((item) => ({
          id: typeof item.id === 'string' && item.id ? item.id : createUid('role'),
          role: typeof item.role === 'string' ? item.role : '',
          name: typeof item.name === 'string' ? item.name : '',
        }))
    : [];

  const rawTech =
    typeof r.generalTech === 'object' && r.generalTech !== null
      ? (r.generalTech as Record<string, unknown>)
      : {};
  const emptyTech = createEmptyGeneralTech();

  const rawYear = typeof r.year === 'string' ? r.year.trim() : '';
  const year = /^\d{4}$/.test(rawYear) ? rawYear : '';

  return {
    id,
    name,
    year,
    description: typeof r.description === 'string' ? r.description : '',
    roles,
    generalTech: {
      camera: typeof rawTech.camera === 'string' ? rawTech.camera : emptyTech.camera,
      lens: typeof rawTech.lens === 'string' ? rawTech.lens : emptyTech.lens,
      pictureProfile:
        typeof rawTech.pictureProfile === 'string'
          ? rawTech.pictureProfile
          : emptyTech.pictureProfile,
      projectSettings:
        typeof rawTech.projectSettings === 'string'
          ? rawTech.projectSettings
          : emptyTech.projectSettings,
      audioSetup:
        typeof rawTech.audioSetup === 'string' ? rawTech.audioSetup : emptyTech.audioSetup,
      notes: typeof rawTech.notes === 'string' ? rawTech.notes : emptyTech.notes,
    },
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : now,
  };
}

function normalizeLog(raw: unknown): FilmLog | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.trim() ? r.id : createUid('log');
  const projectId = typeof r.projectId === 'string' ? r.projectId : '';
  const filename = typeof r.filename === 'string' ? r.filename : '';
  const title = typeof r.title === 'string' ? r.title : filename || 'Untitled clip';
  const now = new Date().toISOString();

  const validRatings: LogRating[] = ['usable', 'maybe', 'not_usable', 'unrated'];
  const rating: LogRating = validRatings.includes(r.rating as LogRating)
    ? (r.rating as LogRating)
    : mapLegacyRating(r.rating);

  const emptyTech = createEmptyFilmLogTech();
  const rawTech =
    typeof r.tech === 'object' && r.tech !== null ? (r.tech as Record<string, unknown>) : {};

  const rawClipDate = typeof r.clipDate === 'string' ? r.clipDate.trim() : '';
  const clipDate = /^\d{4}-\d{2}-\d{2}$/.test(rawClipDate) ? rawClipDate : '';

  const people: string[] = [];
  if (Array.isArray(r.people)) {
    const seen = new Set<string>();
    for (const item of r.people) {
      if (typeof item !== 'string') continue;
      const cleaned = item.trim().slice(0, 80);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      people.push(cleaned);
      if (people.length >= 25) break;
    }
  }

  return {
    id,
    projectId,
    title,
    filename,
    clipDate,
    people,
    rating,
    favorite: Boolean(r.favorite),
    notes: typeof r.notes === 'string' ? r.notes : '',
    source: r.source === 'mediainfo' ? 'mediainfo' : 'manual',
    tech: {
      format: typeof rawTech.format === 'string' ? rawTech.format : emptyTech.format,
      duration: typeof rawTech.duration === 'string' ? rawTech.duration : emptyTech.duration,
      fileSize: typeof rawTech.fileSize === 'string' ? rawTech.fileSize : emptyTech.fileSize,
      overallBitrate:
        typeof rawTech.overallBitrate === 'string'
          ? rawTech.overallBitrate
          : emptyTech.overallBitrate,
      recordedDate:
        typeof rawTech.recordedDate === 'string' ? rawTech.recordedDate : emptyTech.recordedDate,
      resolution:
        typeof rawTech.resolution === 'string' ? rawTech.resolution : emptyTech.resolution,
      fps: typeof rawTech.fps === 'string' ? rawTech.fps : emptyTech.fps,
      videoCodec:
        typeof rawTech.videoCodec === 'string' ? rawTech.videoCodec : emptyTech.videoCodec,
      videoBitrate:
        typeof rawTech.videoBitrate === 'string' ? rawTech.videoBitrate : emptyTech.videoBitrate,
      colorProfile:
        typeof rawTech.colorProfile === 'string' ? rawTech.colorProfile : emptyTech.colorProfile,
      bitDepth: typeof rawTech.bitDepth === 'string' ? rawTech.bitDepth : emptyTech.bitDepth,
      aspectRatio:
        typeof rawTech.aspectRatio === 'string' ? rawTech.aspectRatio : emptyTech.aspectRatio,
      audioCodec:
        typeof rawTech.audioCodec === 'string' ? rawTech.audioCodec : emptyTech.audioCodec,
      audioChannels:
        typeof rawTech.audioChannels === 'string'
          ? rawTech.audioChannels
          : emptyTech.audioChannels,
      sampleRate:
        typeof rawTech.sampleRate === 'string' ? rawTech.sampleRate : emptyTech.sampleRate,
      audioBitrate:
        typeof rawTech.audioBitrate === 'string' ? rawTech.audioBitrate : emptyTech.audioBitrate,
      audioBitDepth:
        typeof rawTech.audioBitDepth === 'string'
          ? rawTech.audioBitDepth
          : emptyTech.audioBitDepth,
    },
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : now,
  };
}

export function loadProjects(): KlippioProject[] {
  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(normalizeProject).filter((p): p is KlippioProject => p !== null);
      }
    }

    // One-time gentle migration from v1 localStorage if present
    const legacyRaw = window.localStorage.getItem(LEGACY_PROJECTS_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      if (Array.isArray(parsed)) {
        const migrated = parsed
          .map(normalizeProject)
          .filter((p): p is KlippioProject => p !== null);
        if (migrated.length > 0) {
          saveProjects(migrated);
          return migrated;
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function saveProjects(projects: KlippioProject[]): void {
  try {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadFilmLogs(): FilmLog[] {
  try {
    const raw = window.localStorage.getItem(LOGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(normalizeLog).filter((l): l is FilmLog => l !== null);
      }
    }

    // One-time gentle migration from v1 localStorage clips if present
    const legacyRaw = window.localStorage.getItem(LEGACY_CLIPS_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      if (Array.isArray(parsed)) {
        const now = new Date().toISOString();
        const migrated: FilmLog[] = parsed
          .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
          .map((item) => {
            const tech = createEmptyFilmLogTech();
            tech.duration = typeof item.duration === 'string' ? item.duration : '';
            tech.resolution = typeof item.resolution === 'string' ? item.resolution : '';
            tech.fps = typeof item.fps === 'string' ? item.fps : '';
            tech.videoCodec = typeof item.codec === 'string' ? item.codec : '';
            tech.audioCodec = typeof item.audio === 'string' ? item.audio : '';
            tech.recordedDate = typeof item.shootDate === 'string' ? item.shootDate : '';
            if (typeof item.fileSizeMb === 'number' && item.fileSizeMb > 0) {
              tech.fileSize =
                item.fileSizeMb >= 1024
                  ? `${(item.fileSizeMb / 1024).toFixed(2)} GB`
                  : `${item.fileSizeMb.toFixed(1)} MB`;
            }
            const rawShootDate = typeof item.shootDate === 'string' ? item.shootDate.trim() : '';
            const clipDate = /^\d{4}-\d{2}-\d{2}$/.test(rawShootDate) ? rawShootDate : '';
            return {
              id: typeof item.id === 'string' ? item.id : createUid('log'),
              projectId: typeof item.projectId === 'string' ? item.projectId : '',
              title:
                typeof item.title === 'string' && item.title
                  ? item.title
                  : typeof item.filename === 'string'
                    ? item.filename
                    : 'Untitled clip',
              filename: typeof item.filename === 'string' ? item.filename : '',
              clipDate,
              people: [],
              rating: mapLegacyRating(item.rating),
              favorite: Boolean(item.favorite),
              notes: typeof item.notes === 'string' ? item.notes : '',
              source: 'manual',
              tech,
              createdAt: now,
              updatedAt: now,
            };
          });
        if (migrated.length > 0) {
          saveFilmLogs(migrated);
          return migrated;
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function saveFilmLogs(logs: FilmLog[]): void {
  try {
    window.localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalKlippioData(): void {
  try {
    window.localStorage.removeItem(PROJECTS_KEY);
    window.localStorage.removeItem(LOGS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function createNewProject(name: string, description = '', year = ''): KlippioProject {
  const now = new Date().toISOString();
  const cleanYear = /^\d{4}$/.test(year.trim()) ? year.trim() : '';
  return {
    id: createUid('proj'),
    name: name.trim() || 'Untitled project',
    year: cleanYear,
    description: description.trim(),
    roles: [],
    generalTech: createEmptyGeneralTech(),
    createdAt: now,
    updatedAt: now,
  };
}

export function createBlankFilmLog(projectId: string): FilmLog {
  const now = new Date().toISOString();
  return {
    id: createUid('log'),
    projectId,
    title: '',
    filename: '',
    clipDate: '',
    people: [],
    rating: 'unrated',
    favorite: false,
    notes: '',
    source: 'manual',
    tech: createEmptyFilmLogTech(),
    createdAt: now,
    updatedAt: now,
  };
}

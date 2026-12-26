import {
  DEFAULT_PREFERENCES,
  generateDocId,
  sanitizeClipInput,
  sanitizePreferencesInput,
  sanitizeProjectInput,
  type FilmClip,
  type FilmClipInput,
  type FilmProject,
  type FilmProjectInput,
  type UserPreferencesInput,
} from '../types/clip';

const PROJECTS_KEY = 'klippio_local_projects_v1';
const CLIPS_KEY = 'klippio_local_clips_v1';
const PREFS_KEY = 'klippio_local_prefs_v1';

export function readLocalProjects(): FilmProject[] {
  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalProjects(projects: FilmProject[]): void {
  try {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Ignore quota errors
  }
}

export function readLocalClips(): FilmClip[] {
  try {
    const raw = window.localStorage.getItem(CLIPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalClips(clips: FilmClip[]): void {
  try {
    window.localStorage.setItem(CLIPS_KEY, JSON.stringify(clips));
  } catch {
    // Ignore quota errors
  }
}

export function readLocalPreferences(): UserPreferencesInput {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    return sanitizePreferencesInput({ ...DEFAULT_PREFERENCES, ...JSON.parse(raw) });
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function writeLocalPreferences(prefs: UserPreferencesInput): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(sanitizePreferencesInput(prefs)));
  } catch {
    // Ignore quota errors
  }
}

export function clearLocalArchive(): void {
  try {
    window.localStorage.removeItem(PROJECTS_KEY);
    window.localStorage.removeItem(CLIPS_KEY);
  } catch {
    // Ignore
  }
}

export function buildLocalProject(input: FilmProjectInput): FilmProject {
  const sanitized = sanitizeProjectInput(input);
  return {
    id: generateDocId('proj'),
    ownerId: 'local',
    ...sanitized,
    createdAt: null,
    updatedAt: null,
  };
}

export function buildLocalClip(input: FilmClipInput): FilmClip {
  const sanitized = sanitizeClipInput(input);
  return {
    id: generateDocId('clip'),
    ownerId: 'local',
    ...sanitized,
    createdAt: null,
    updatedAt: null,
  };
}

import type { Timestamp } from 'firebase/firestore';

export type ClipRating = 'select' | 'usable' | 'broll' | 'archive' | 'reject';

export const CLIP_RATINGS: ClipRating[] = [
  'select',
  'usable',
  'broll',
  'archive',
  'reject',
];

export const RATING_LABELS: Record<ClipRating, string> = {
  select: 'Select',
  usable: 'Usable',
  broll: 'B-roll',
  archive: 'Archive',
  reject: 'Reject',
};

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  id: 128,
  projectName: 120,
  projectDescription: 400,
  filename: 180,
  title: 180,
  shootDate: 10,
  shootTime: 16,
  scene: 60,
  take: 30,
  roll: 40,
  duration: 20,
  timecode: 20,
  camera: 80,
  lens: 80,
  resolution: 40,
  fps: 20,
  codec: 80,
  iso: 30,
  shutter: 30,
  aperture: 30,
  audio: 80,
  location: 140,
  storagePath: 260,
  notes: 4000,
  maxTags: 15,
  tagMaxLength: 40,
  maxFileSizeMb: 10000000,
} as const;

export const PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  optionalId: /^$|^[a-zA-Z0-9_-]+$/,
  shootDate: /^\d{4}-\d{2}-\d{2}$/,
  shootTime: /^$|^\d{2}:\d{2}(:\d{2})?$/,
} as const;

export interface FilmProject {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  archived: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FilmProjectInput {
  name: string;
  description: string;
  archived?: boolean;
}

export interface FilmClip {
  id: string;
  ownerId: string;
  projectId: string;
  filename: string;
  title: string;
  shootDate: string; // YYYY-MM-DD
  shootTime: string; // HH:MM or HH:MM:SS or ''
  scene: string;
  take: string;
  roll: string;
  duration: string;
  timecode: string;
  camera: string;
  lens: string;
  resolution: string;
  fps: string;
  codec: string;
  iso: string;
  shutter: string;
  aperture: string;
  audio: string;
  location: string;
  storagePath: string;
  fileSizeMb: number;
  rating: ClipRating;
  favorite: boolean;
  tags: string[];
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type FilmClipInput = Omit<FilmClip, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface UserPreferences {
  ownerId: string;
  defaultCamera: string;
  defaultLens: string;
  defaultResolution: string;
  defaultFps: string;
  defaultCodec: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type UserPreferencesInput = Omit<UserPreferences, 'ownerId' | 'createdAt' | 'updatedAt'>;

export const DEFAULT_PREFERENCES: UserPreferencesInput = {
  defaultCamera: '',
  defaultLens: '',
  defaultResolution: '4K UHD',
  defaultFps: '25 fps',
  defaultCodec: '',
};

export function clampString(value: string | undefined | null, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export function sanitizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of tags) {
    const t = raw.trim().toLowerCase().slice(0, FIELD_LIMITS.tagMaxLength);
    if (t.length > 0 && !seen.has(t)) {
      seen.add(t);
      cleaned.push(t);
    }
    if (cleaned.length >= FIELD_LIMITS.maxTags) break;
  }
  return cleaned;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeClipInput(input: FilmClipInput): FilmClipInput {
  const shootDateRaw = clampString(input.shootDate, FIELD_LIMITS.shootDate);
  const shootDate = PATTERNS.shootDate.test(shootDateRaw) ? shootDateRaw : getTodayIsoDate();

  const shootTimeRaw = clampString(input.shootTime, FIELD_LIMITS.shootTime);
  const shootTime = PATTERNS.shootTime.test(shootTimeRaw) ? shootTimeRaw : '';

  const projectIdRaw = clampString(input.projectId, FIELD_LIMITS.id);
  const projectId = PATTERNS.optionalId.test(projectIdRaw) ? projectIdRaw : '';

  const filename = clampString(input.filename, FIELD_LIMITS.filename) || 'UNTITLED_CLIP.MOV';
  const title = clampString(input.title, FIELD_LIMITS.title) || filename;

  const rating: ClipRating = CLIP_RATINGS.includes(input.rating) ? input.rating : 'usable';
  const parsedSize = Number(input.fileSizeMb);
  const fileSizeMb = Number.isFinite(parsedSize) && parsedSize >= 0
    ? Math.min(Math.round(parsedSize * 100) / 100, FIELD_LIMITS.maxFileSizeMb)
    : 0;

  return {
    projectId,
    filename,
    title,
    shootDate,
    shootTime,
    scene: clampString(input.scene, FIELD_LIMITS.scene),
    take: clampString(input.take, FIELD_LIMITS.take),
    roll: clampString(input.roll, FIELD_LIMITS.roll),
    duration: clampString(input.duration, FIELD_LIMITS.duration),
    timecode: clampString(input.timecode, FIELD_LIMITS.timecode),
    camera: clampString(input.camera, FIELD_LIMITS.camera),
    lens: clampString(input.lens, FIELD_LIMITS.lens),
    resolution: clampString(input.resolution, FIELD_LIMITS.resolution),
    fps: clampString(input.fps, FIELD_LIMITS.fps),
    codec: clampString(input.codec, FIELD_LIMITS.codec),
    iso: clampString(input.iso, FIELD_LIMITS.iso),
    shutter: clampString(input.shutter, FIELD_LIMITS.shutter),
    aperture: clampString(input.aperture, FIELD_LIMITS.aperture),
    audio: clampString(input.audio, FIELD_LIMITS.audio),
    location: clampString(input.location, FIELD_LIMITS.location),
    storagePath: clampString(input.storagePath, FIELD_LIMITS.storagePath),
    fileSizeMb,
    rating,
    favorite: Boolean(input.favorite),
    tags: sanitizeTags(input.tags ?? []),
    notes: (input.notes ?? '').slice(0, FIELD_LIMITS.notes),
  };
}

export function sanitizeProjectInput(input: FilmProjectInput): Required<FilmProjectInput> {
  return {
    name: clampString(input.name, FIELD_LIMITS.projectName) || 'Untitled project',
    description: clampString(input.description, FIELD_LIMITS.projectDescription),
    archived: Boolean(input.archived),
  };
}

export function sanitizePreferencesInput(input: UserPreferencesInput): UserPreferencesInput {
  return {
    defaultCamera: clampString(input.defaultCamera, FIELD_LIMITS.camera),
    defaultLens: clampString(input.defaultLens, FIELD_LIMITS.lens),
    defaultResolution: clampString(input.defaultResolution, FIELD_LIMITS.resolution),
    defaultFps: clampString(input.defaultFps, FIELD_LIMITS.fps),
    defaultCodec: clampString(input.defaultCodec, FIELD_LIMITS.codec),
  };
}

export function generateDocId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`.slice(0, FIELD_LIMITS.id);
}

const ENGLISH_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const ENGLISH_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatSwedishDateFull(isoDate: string): string {
  if (!PATTERNS.shootDate.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = ENGLISH_WEEKDAYS[dt.getDay()];
  const month = ENGLISH_MONTHS[m - 1];
  return `${weekday}, ${month} ${d}, ${y}`;
}

export function formatSwedishDateShort(isoDate: string): string {
  if (!PATTERNS.shootDate.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${ENGLISH_MONTHS_SHORT[m - 1]} ${d}, ${y}`;
}

export function formatSwedishMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return yearMonth;
  return `${ENGLISH_MONTHS[m - 1]} ${y}`;
}

export function parseDurationToSeconds(duration: string): number {
  const trimmed = duration.trim();
  if (!trimmed) return 0;
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return 0;
}

export function formatSecondsToDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function formatFileSize(mb: number): string {
  if (!mb || mb <= 0) return '';
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
}

export interface ExtractedVideoMetadata {
  filename: string;
  shootDate: string;
  shootTime: string;
  duration: string;
  resolution: string;
  fileSizeMb: number;
}

export function extractLocalVideoMetadata(file: File): Promise<ExtractedVideoMetadata> {
  return new Promise((resolve) => {
    const dt = new Date(file.lastModified || Date.now());
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');

    const baseResult: ExtractedVideoMetadata = {
      filename: clampString(file.name, FIELD_LIMITS.filename),
      shootDate: `${y}-${m}-${d}`,
      shootTime: `${hh}:${mm}`,
      duration: '',
      resolution: '',
      fileSizeMb: Math.round((file.size / (1024 * 1024)) * 100) / 100,
    };

    if (!file.type.startsWith('video/')) {
      resolve(baseResult);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';

    const finish = (extra?: Partial<ExtractedVideoMetadata>) => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
      resolve({ ...baseResult, ...extra });
    };

    const timeout = window.setTimeout(() => finish(), 3500);

    video.onloadedmetadata = () => {
      window.clearTimeout(timeout);
      const w = video.videoWidth;
      const h = video.videoHeight;
      let resolution = '';
      if (w && h) {
        if (w >= 6000) resolution = `6K (${w}×${h})`;
        else if (w === 4096 && h === 2160) resolution = '4K DCI (4096×2160)';
        else if (w === 3840 && h === 2160) resolution = '4K UHD (3840×2160)';
        else if (w === 1920 && h === 1080) resolution = '1080p HD (1920×1080)';
        else resolution = `${w}×${h}`;
      }
      const duration = Number.isFinite(video.duration) && video.duration > 0
        ? formatSecondsToDuration(video.duration)
        : '';
      finish({ resolution, duration });
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      finish();
    };

    video.src = objectUrl;
  });
}

export function exportClipsToCsv(clips: FilmClip[], projectMap: Map<string, string>): string {
  const headers = [
    'Date',
    'Time',
    'Filename',
    'Title',
    'Project',
    'Scene',
    'Take',
    'Roll',
    'Duration',
    'Timecode',
    'Camera',
    'Lens',
    'Resolution',
    'FPS',
    'Codec/Profile',
    'ISO',
    'Shutter',
    'Aperture',
    'Audio',
    'Location',
    'Storage Path',
    'Size (MB)',
    'Rating',
    'Favorite',
    'Tags',
    'Notes',
  ];

  const escape = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = clips.map((c) => [
    c.shootDate,
    c.shootTime,
    c.filename,
    c.title,
    c.projectId ? projectMap.get(c.projectId) ?? '' : '',
    c.scene,
    c.take,
    c.roll,
    c.duration,
    c.timecode,
    c.camera,
    c.lens,
    c.resolution,
    c.fps,
    c.codec,
    c.iso,
    c.shutter,
    c.aperture,
    c.audio,
    c.location,
    c.storagePath,
    c.fileSizeMb || '',
    RATING_LABELS[c.rating] ?? c.rating,
    c.favorite ? 'Yes' : 'No',
    c.tags.join('; '),
    c.notes,
  ]);

  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}

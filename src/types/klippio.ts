export type LogRating = 'usable' | 'maybe' | 'not_usable' | 'unrated';

export const LOG_RATINGS: LogRating[] = ['usable', 'maybe', 'not_usable', 'unrated'];

export const LOG_RATING_LABELS: Record<LogRating, string> = {
  usable: 'Usable',
  maybe: 'Maybe / Backup',
  not_usable: 'Not usable',
  unrated: 'Unrated',
};

export interface ProjectRole {
  id: string;
  role: string;
  name: string;
}

export interface ProjectGeneralTech {
  camera: string;
  lens: string;
  pictureProfile: string;
  projectSettings: string;
  audioSetup: string;
  notes: string;
}

export interface KlippioProject {
  id: string;
  name: string;
  year: string; // 4-digit year e.g. '2026' or ''
  description: string;
  roles: ProjectRole[];
  generalTech: ProjectGeneralTech;
  createdAt: string;
  updatedAt: string;
}

export interface FilmLogTech {
  // General
  format: string;
  duration: string;
  fileSize: string;
  overallBitrate: string;
  recordedDate: string;
  // Video
  resolution: string;
  fps: string;
  videoCodec: string;
  videoBitrate: string;
  colorProfile: string;
  bitDepth: string;
  aspectRatio: string;
  // Audio
  audioCodec: string;
  audioChannels: string;
  sampleRate: string;
  audioBitrate: string;
  audioBitDepth: string;
}

export interface FilmLog {
  id: string;
  projectId: string;
  title: string;
  filename: string;
  clipDate: string; // YYYY-MM-DD or ''
  people: string[];
  rating: LogRating;
  favorite: boolean;
  notes: string;
  source: 'mediainfo' | 'manual';
  tech: FilmLogTech;
  createdAt: string;
  updatedAt: string;
}

export interface PdfExportSections {
  projectInfo: boolean;
  rating: boolean;
  notes: boolean;
  generalTech: boolean;
  videoTech: boolean;
  audioTech: boolean;
}

export interface PdfExportConfig {
  mode: 'detailed' | 'custom';
  selectedLogIds: string[];
  sections: PdfExportSections;
}

export const DEFAULT_EXPORT_SECTIONS: PdfExportSections = {
  projectInfo: true,
  rating: true,
  notes: true,
  generalTech: true,
  videoTech: true,
  audioTech: true,
};

export function createEmptyGeneralTech(): ProjectGeneralTech {
  return {
    camera: '',
    lens: '',
    pictureProfile: '',
    projectSettings: '',
    audioSetup: '',
    notes: '',
  };
}

export function createEmptyFilmLogTech(): FilmLogTech {
  return {
    format: '',
    duration: '',
    fileSize: '',
    overallBitrate: '',
    recordedDate: '',
    resolution: '',
    fps: '',
    videoCodec: '',
    videoBitrate: '',
    colorProfile: '',
    bitDepth: '',
    aspectRatio: '',
    audioCodec: '',
    audioChannels: '',
    sampleRate: '',
    audioBitrate: '',
    audioBitDepth: '',
  };
}

export function createUid(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;
  return `${prefix}_${rand}`;
}

export function formatShortDate(iso: string): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function buildTechSummary(tech: FilmLogTech): string[] {
  const parts: string[] = [];
  if (tech.resolution) parts.push(tech.resolution);
  if (tech.fps) parts.push(tech.fps);
  if (tech.videoCodec) parts.push(tech.videoCodec);
  if (tech.bitDepth) parts.push(tech.bitDepth);
  if (tech.colorProfile) parts.push(tech.colorProfile);
  if (tech.duration) parts.push(tech.duration);
  return parts;
}

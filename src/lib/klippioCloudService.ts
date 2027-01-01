import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  createEmptyFilmLogTech,
  createEmptyGeneralTech,
  createUid,
  type FilmLog,
  type FilmLogTech,
  type KlippioProject,
  type LogRating,
  type ProjectGeneralTech,
  type ProjectRole,
} from '../types/klippio';

const PROJECTS_COLLECTION = 'klippio_projects';
const LOGS_COLLECTION = 'klippio_logs';

const VALID_RATINGS: LogRating[] = ['usable', 'maybe', 'not_usable', 'unrated'];

function trimStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.slice(0, maxLen) : '';
}

function sanitizeDocId(rawId: string | undefined, prefix: string): string {
  const cleaned = (rawId ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned.length > 0 ? cleaned : createUid(prefix);
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

function sanitizeYear(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  return /^\d{4}$/.test(trimmed) ? trimmed : '';
}

export function sanitizeProjectForCloud(project: KlippioProject): {
  name: string;
  year: string;
  description: string;
  roles: ProjectRole[];
  generalTech: ProjectGeneralTech;
} {
  const name = trimStr(project.name.trim() || 'Untitled project', 120) || 'Untitled project';
  const year = sanitizeYear(project.year);
  const description = trimStr(project.description, 1000);
  const roles: ProjectRole[] = (Array.isArray(project.roles) ? project.roles : [])
    .slice(0, 25)
    .map((r) => ({
      id: sanitizeDocId(r.id, 'role'),
      role: trimStr(r.role, 80),
      name: trimStr(r.name, 100),
    }));

  const rawTech = project.generalTech ?? createEmptyGeneralTech();
  const generalTech: ProjectGeneralTech = {
    camera: trimStr(rawTech.camera, 120),
    lens: trimStr(rawTech.lens, 120),
    pictureProfile: trimStr(rawTech.pictureProfile, 120),
    projectSettings: trimStr(rawTech.projectSettings, 160),
    audioSetup: trimStr(rawTech.audioSetup, 160),
    notes: trimStr(rawTech.notes, 2000),
  };

  return { name, year, description, roles, generalTech };
}

function sanitizeClipDate(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

function sanitizePeople(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const item of val) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, 80);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= 25) break;
  }
  return result;
}

export function sanitizeLogForCloud(log: FilmLog): {
  title: string;
  filename: string;
  clipDate: string;
  people: string[];
  rating: LogRating;
  favorite: boolean;
  notes: string;
  source: 'mediainfo' | 'manual';
  tech: FilmLogTech;
} {
  const rating: LogRating = VALID_RATINGS.includes(log.rating) ? log.rating : 'unrated';
  const source: 'mediainfo' | 'manual' = log.source === 'mediainfo' ? 'mediainfo' : 'manual';
  const rawTech = log.tech ?? createEmptyFilmLogTech();

  const tech: FilmLogTech = {
    format: trimStr(rawTech.format, 120),
    duration: trimStr(rawTech.duration, 120),
    fileSize: trimStr(rawTech.fileSize, 120),
    overallBitrate: trimStr(rawTech.overallBitrate, 120),
    recordedDate: trimStr(rawTech.recordedDate, 120),
    resolution: trimStr(rawTech.resolution, 120),
    fps: trimStr(rawTech.fps, 120),
    videoCodec: trimStr(rawTech.videoCodec, 120),
    videoBitrate: trimStr(rawTech.videoBitrate, 120),
    colorProfile: trimStr(rawTech.colorProfile, 120),
    bitDepth: trimStr(rawTech.bitDepth, 120),
    aspectRatio: trimStr(rawTech.aspectRatio, 120),
    audioCodec: trimStr(rawTech.audioCodec, 120),
    audioChannels: trimStr(rawTech.audioChannels, 120),
    sampleRate: trimStr(rawTech.sampleRate, 120),
    audioBitrate: trimStr(rawTech.audioBitrate, 120),
    audioBitDepth: trimStr(rawTech.audioBitDepth, 120),
  };

  return {
    title: trimStr(log.title, 200),
    filename: trimStr(log.filename, 260),
    clipDate: sanitizeClipDate(log.clipDate),
    people: sanitizePeople(log.people),
    rating,
    favorite: Boolean(log.favorite),
    notes: trimStr(log.notes, 8000),
    source,
    tech,
  };
}

export function subscribeToKlippioProjects(
  uid: string,
  onData: (projects: KlippioProject[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, PROJECTS_COLLECTION),
    where('ownerId', '==', uid),
    limit(100),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: KlippioProject[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const emptyTech = createEmptyGeneralTech();
        const rawTech =
          typeof data.generalTech === 'object' && data.generalTech !== null
            ? (data.generalTech as Record<string, unknown>)
            : {};

        const roles: ProjectRole[] = Array.isArray(data.roles)
          ? data.roles
              .filter(
                (item): item is Record<string, unknown> =>
                  typeof item === 'object' && item !== null,
              )
              .map((item) => ({
                id: sanitizeDocId(typeof item.id === 'string' ? item.id : undefined, 'role'),
                role: trimStr(item.role, 80),
                name: trimStr(item.name, 100),
              }))
          : [];

        return {
          id: docSnap.id,
          name: trimStr(data.name, 120) || 'Untitled project',
          year: sanitizeYear(data.year),
          description: trimStr(data.description, 1000),
          roles,
          generalTech: {
            camera: trimStr(rawTech.camera, 120) || emptyTech.camera,
            lens: trimStr(rawTech.lens, 120) || emptyTech.lens,
            pictureProfile: trimStr(rawTech.pictureProfile, 120) || emptyTech.pictureProfile,
            projectSettings: trimStr(rawTech.projectSettings, 160) || emptyTech.projectSettings,
            audioSetup: trimStr(rawTech.audioSetup, 160) || emptyTech.audioSetup,
            notes: trimStr(rawTech.notes, 2000) || emptyTech.notes,
          },
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });

      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PROJECTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeToKlippioLogs(
  uid: string,
  onData: (logs: FilmLog[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, LOGS_COLLECTION),
    where('ownerId', '==', uid),
    limit(500),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FilmLog[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const emptyTech = createEmptyFilmLogTech();
        const rawTech =
          typeof data.tech === 'object' && data.tech !== null
            ? (data.tech as Record<string, unknown>)
            : {};

        const rating: LogRating = VALID_RATINGS.includes(data.rating as LogRating)
          ? (data.rating as LogRating)
          : 'unrated';

        return {
          id: docSnap.id,
          projectId: trimStr(data.projectId, 128),
          title: trimStr(data.title, 200),
          filename: trimStr(data.filename, 260),
          clipDate: sanitizeClipDate(data.clipDate),
          people: sanitizePeople(data.people),
          rating,
          favorite: Boolean(data.favorite),
          notes: trimStr(data.notes, 8000),
          source: data.source === 'mediainfo' ? 'mediainfo' : 'manual',
          tech: {
            format: trimStr(rawTech.format, 120) || emptyTech.format,
            duration: trimStr(rawTech.duration, 120) || emptyTech.duration,
            fileSize: trimStr(rawTech.fileSize, 120) || emptyTech.fileSize,
            overallBitrate: trimStr(rawTech.overallBitrate, 120) || emptyTech.overallBitrate,
            recordedDate: trimStr(rawTech.recordedDate, 120) || emptyTech.recordedDate,
            resolution: trimStr(rawTech.resolution, 120) || emptyTech.resolution,
            fps: trimStr(rawTech.fps, 120) || emptyTech.fps,
            videoCodec: trimStr(rawTech.videoCodec, 120) || emptyTech.videoCodec,
            videoBitrate: trimStr(rawTech.videoBitrate, 120) || emptyTech.videoBitrate,
            colorProfile: trimStr(rawTech.colorProfile, 120) || emptyTech.colorProfile,
            bitDepth: trimStr(rawTech.bitDepth, 120) || emptyTech.bitDepth,
            aspectRatio: trimStr(rawTech.aspectRatio, 120) || emptyTech.aspectRatio,
            audioCodec: trimStr(rawTech.audioCodec, 120) || emptyTech.audioCodec,
            audioChannels: trimStr(rawTech.audioChannels, 120) || emptyTech.audioChannels,
            sampleRate: trimStr(rawTech.sampleRate, 120) || emptyTech.sampleRate,
            audioBitrate: trimStr(rawTech.audioBitrate, 120) || emptyTech.audioBitrate,
            audioBitDepth: trimStr(rawTech.audioBitDepth, 120) || emptyTech.audioBitDepth,
          },
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });

      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, LOGS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createCloudProject(uid: string, project: KlippioProject): Promise<string> {
  const projectId = sanitizeDocId(project.id, 'proj');
  const sanitized = sanitizeProjectForCloud(project);
  const docPath = `${PROJECTS_COLLECTION}/${projectId}`;
  try {
    await setDoc(doc(db, PROJECTS_COLLECTION, projectId), {
      ownerId: uid,
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateCloudProject(project: KlippioProject): Promise<void> {
  const projectId = sanitizeDocId(project.id, 'proj');
  const sanitized = sanitizeProjectForCloud(project);
  const docPath = `${PROJECTS_COLLECTION}/${projectId}`;
  try {
    await updateDoc(doc(db, PROJECTS_COLLECTION, projectId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCloudProjectWithLogs(
  projectId: string,
  logIds: string[],
): Promise<void> {
  const safeProjectId = sanitizeDocId(projectId, 'proj');
  const docPath = `${PROJECTS_COLLECTION}/${safeProjectId}`;
  try {
    // Delete associated logs in batches of 400
    for (let i = 0; i < logIds.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = logIds.slice(i, i + 400);
      for (const logId of chunk) {
        batch.delete(doc(db, LOGS_COLLECTION, sanitizeDocId(logId, 'log')));
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, PROJECTS_COLLECTION, safeProjectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function createCloudLog(uid: string, log: FilmLog): Promise<string> {
  const logId = sanitizeDocId(log.id, 'log');
  const safeProjectId = sanitizeDocId(log.projectId, 'proj');
  const sanitized = sanitizeLogForCloud(log);
  const docPath = `${LOGS_COLLECTION}/${logId}`;
  try {
    await setDoc(doc(db, LOGS_COLLECTION, logId), {
      ownerId: uid,
      projectId: safeProjectId,
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function createCloudLogsBatch(uid: string, logs: FilmLog[]): Promise<void> {
  if (logs.length === 0) return;
  try {
    for (let i = 0; i < logs.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = logs.slice(i, i + 400);
      for (const log of chunk) {
        const logId = sanitizeDocId(log.id, 'log');
        const safeProjectId = sanitizeDocId(log.projectId, 'proj');
        const sanitized = sanitizeLogForCloud(log);
        batch.set(doc(db, LOGS_COLLECTION, logId), {
          ownerId: uid,
          projectId: safeProjectId,
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, LOGS_COLLECTION);
  }
}

export async function updateCloudLog(log: FilmLog): Promise<void> {
  const logId = sanitizeDocId(log.id, 'log');
  const sanitized = sanitizeLogForCloud(log);
  const docPath = `${LOGS_COLLECTION}/${logId}`;
  try {
    await updateDoc(doc(db, LOGS_COLLECTION, logId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function toggleCloudLogFavorite(logId: string, favorite: boolean): Promise<void> {
  const safeLogId = sanitizeDocId(logId, 'log');
  const docPath = `${LOGS_COLLECTION}/${safeLogId}`;
  try {
    await updateDoc(doc(db, LOGS_COLLECTION, safeLogId), {
      favorite: Boolean(favorite),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCloudLog(logId: string): Promise<void> {
  const safeLogId = sanitizeDocId(logId, 'log');
  const docPath = `${LOGS_COLLECTION}/${safeLogId}`;
  try {
    await deleteDoc(doc(db, LOGS_COLLECTION, safeLogId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function migrateLocalKlippioToCloud(
  uid: string,
  localProjects: KlippioProject[],
  localLogs: FilmLog[],
): Promise<void> {
  const projectIdMap = new Map<string, string>();
  try {
    // 1. Create projects first so ownsKlippioProject() passes for every child log
    for (const proj of localProjects) {
      const newProjId = createUid('proj');
      projectIdMap.set(proj.id, newProjId);
      const sanitizedProj = sanitizeProjectForCloud(proj);
      await setDoc(doc(db, PROJECTS_COLLECTION, newProjId), {
        ownerId: uid,
        ...sanitizedProj,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 2. Write logs with remapped projectIds in batches
    const mappedLogs: FilmLog[] = [];
    for (const log of localLogs) {
      const targetProjectId = projectIdMap.get(log.projectId);
      if (!targetProjectId) continue;
      mappedLogs.push({
        ...log,
        id: createUid('log'),
        projectId: targetProjectId,
      });
    }

    if (mappedLogs.length > 0) {
      await createCloudLogsBatch(uid, mappedLogs);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PROJECTS_COLLECTION);
  }
}

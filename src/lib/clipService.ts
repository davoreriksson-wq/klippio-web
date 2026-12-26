import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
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
  type UserPreferences,
  type UserPreferencesInput,
} from '../types/clip';

const CLIPS_COLLECTION = 'clips';
const PROJECTS_COLLECTION = 'projects';

export function subscribeToClips(
  uid: string,
  onData: (clips: FilmClip[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, CLIPS_COLLECTION),
    where('ownerId', '==', uid),
    limit(250),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FilmClip[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(data.ownerId ?? ''),
          projectId: String(data.projectId ?? ''),
          filename: String(data.filename ?? ''),
          title: String(data.title ?? ''),
          shootDate: String(data.shootDate ?? ''),
          shootTime: String(data.shootTime ?? ''),
          scene: String(data.scene ?? ''),
          take: String(data.take ?? ''),
          roll: String(data.roll ?? ''),
          duration: String(data.duration ?? ''),
          timecode: String(data.timecode ?? ''),
          camera: String(data.camera ?? ''),
          lens: String(data.lens ?? ''),
          resolution: String(data.resolution ?? ''),
          fps: String(data.fps ?? ''),
          codec: String(data.codec ?? ''),
          iso: String(data.iso ?? ''),
          shutter: String(data.shutter ?? ''),
          aperture: String(data.aperture ?? ''),
          audio: String(data.audio ?? ''),
          location: String(data.location ?? ''),
          storagePath: String(data.storagePath ?? ''),
          fileSizeMb: typeof data.fileSizeMb === 'number' ? data.fileSizeMb : 0,
          rating: data.rating ?? 'usable',
          favorite: Boolean(data.favorite),
          tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
          notes: String(data.notes ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, CLIPS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeToProjects(
  uid: string,
  onData: (projects: FilmProject[]) => void,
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
      const items: FilmProject[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(data.ownerId ?? ''),
          name: String(data.name ?? ''),
          description: String(data.description ?? ''),
          archived: Boolean(data.archived),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      items.sort((a, b) => a.name.localeCompare(b.name, 'en'));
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

export async function createClip(uid: string, input: FilmClipInput): Promise<string> {
  const clipId = generateDocId('clip');
  const sanitized = sanitizeClipInput(input);
  const docPath = `${CLIPS_COLLECTION}/${clipId}`;
  try {
    await setDoc(doc(db, CLIPS_COLLECTION, clipId), {
      ownerId: uid,
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return clipId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateClip(clipId: string, input: FilmClipInput): Promise<void> {
  const sanitized = sanitizeClipInput(input);
  const docPath = `${CLIPS_COLLECTION}/${clipId}`;
  try {
    await updateDoc(doc(db, CLIPS_COLLECTION, clipId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function toggleClipFavorite(clipId: string, favorite: boolean): Promise<void> {
  const docPath = `${CLIPS_COLLECTION}/${clipId}`;
  try {
    await updateDoc(doc(db, CLIPS_COLLECTION, clipId), {
      favorite: Boolean(favorite),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteClip(clipId: string): Promise<void> {
  const docPath = `${CLIPS_COLLECTION}/${clipId}`;
  try {
    await deleteDoc(doc(db, CLIPS_COLLECTION, clipId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function createProject(uid: string, input: FilmProjectInput): Promise<string> {
  const projectId = generateDocId('proj');
  const sanitized = sanitizeProjectInput(input);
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

export async function updateProject(projectId: string, input: FilmProjectInput): Promise<void> {
  const sanitized = sanitizeProjectInput(input);
  const docPath = `${PROJECTS_COLLECTION}/${projectId}`;
  try {
    await updateDoc(doc(db, PROJECTS_COLLECTION, projectId), {
      name: sanitized.name,
      description: sanitized.description,
      archived: sanitized.archived,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  const docPath = `${PROJECTS_COLLECTION}/${projectId}`;
  try {
    await deleteDoc(doc(db, PROJECTS_COLLECTION, projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function loadUserPreferences(
  uid: string,
): Promise<{ data: UserPreferencesInput; exists: boolean }> {
  const docPath = `users/${uid}/settings/preferences`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'settings', 'preferences'));
    if (!snap.exists()) {
      return { data: { ...DEFAULT_PREFERENCES }, exists: false };
    }
    const raw = snap.data() as Partial<UserPreferences>;
    return {
      exists: true,
      data: {
        defaultCamera: String(raw.defaultCamera ?? ''),
        defaultLens: String(raw.defaultLens ?? ''),
        defaultResolution: String(raw.defaultResolution ?? '4K UHD'),
        defaultFps: String(raw.defaultFps ?? '25 fps'),
        defaultCodec: String(raw.defaultCodec ?? ''),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function saveUserPreferences(
  uid: string,
  input: UserPreferencesInput,
  exists: boolean,
): Promise<void> {
  const sanitized = sanitizePreferencesInput(input);
  const docRef = doc(db, 'users', uid, 'settings', 'preferences');
  const docPath = `users/${uid}/settings/preferences`;
  try {
    if (exists) {
      await updateDoc(docRef, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, docPath);
  }
}

export async function migrateLocalDataToCloud(
  uid: string,
  localProjects: FilmProject[],
  localClips: FilmClip[],
): Promise<void> {
  const projectIdMap = new Map<string, string>();
  try {
    // 1. Create projects first so clip relational projectId exists() checks pass
    for (const proj of localProjects) {
      const newProjId = generateDocId('proj');
      projectIdMap.set(proj.id, newProjId);
      const sanitizedProj = sanitizeProjectInput({
        name: proj.name,
        description: proj.description,
        archived: proj.archived,
      });
      await setDoc(doc(db, PROJECTS_COLLECTION, newProjId), {
        ownerId: uid,
        ...sanitizedProj,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 2. Batch write clips with remapped projectIds
    if (localClips.length > 0) {
      const batch = writeBatch(db);
      for (const clip of localClips) {
        const newClipId = generateDocId('clip');
        const mappedProjectId = clip.projectId
          ? projectIdMap.get(clip.projectId) ?? ''
          : '';
        const sanitizedClip = sanitizeClipInput({
          projectId: mappedProjectId,
          filename: clip.filename,
          title: clip.title,
          shootDate: clip.shootDate,
          shootTime: clip.shootTime,
          scene: clip.scene,
          take: clip.take,
          roll: clip.roll,
          duration: clip.duration,
          timecode: clip.timecode,
          camera: clip.camera,
          lens: clip.lens,
          resolution: clip.resolution,
          fps: clip.fps,
          codec: clip.codec,
          iso: clip.iso,
          shutter: clip.shutter,
          aperture: clip.aperture,
          audio: clip.audio,
          location: clip.location,
          storagePath: clip.storagePath,
          fileSizeMb: clip.fileSizeMb,
          rating: clip.rating,
          favorite: clip.favorite,
          tags: clip.tags,
          notes: clip.notes,
        });
        batch.set(doc(db, CLIPS_COLLECTION, newClipId), {
          ownerId: uid,
          ...sanitizedClip,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, CLIPS_COLLECTION);
  }
}

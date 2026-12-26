/**
 * Klippio — Firestore Security Rules "Dirty Dozen" Verification Suite
 *
 * Defines the 12 adversarial payloads from security_spec.md and validates them
 * against the schema and invariant contracts enforced in firestore.rules.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: {
    uid: string;
    emailVerified: boolean;
  };
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByPillar: string;
}

const VALID_CLIP_BASE: Record<string, unknown> = {
  ownerId: 'user_alice',
  projectId: '',
  filename: 'A001_C001.MOV',
  title: 'Testklipp',
  shootDate: '2026-12-24',
  shootTime: '10:00',
  scene: 'Scen 1',
  take: 'Tagning 1',
  roll: 'A001',
  duration: '00:45',
  timecode: '01:00:00:00',
  camera: 'Sony FX3',
  lens: '35mm',
  resolution: '4K UHD',
  fps: '25 fps',
  codec: 'S-Log3',
  iso: '800',
  shutter: '1/50',
  aperture: 'f/2.0',
  audio: 'Intern',
  location: 'Stockholm',
  storagePath: 'SSD_01',
  fileSizeMb: 512,
  rating: 'usable',
  favorite: false,
  tags: ['exteriör'],
  notes: 'Normal anteckning',
  createdAt: 'SERVER_TIMESTAMP',
  updatedAt: 'SERVER_TIMESTAMP',
};

export const DIRTY_DOZEN_PAYLOADS: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Clip Create',
    operation: 'create',
    path: '/clips/clip_spoof_01',
    actor: { uid: 'user_alice', emailVerified: true },
    payload: { ...VALID_CLIP_BASE, ownerId: 'user_bob' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2 (Identity Integrity: data.ownerId == request.auth.uid)',
  },
  {
    id: 2,
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: '/clips/clip_shadow_02',
    actor: { uid: 'user_alice', emailVerified: true },
    payload: { ...VALID_CLIP_BASE, isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2 (Strict Keys: data.keys().hasOnly(...))',
  },
  {
    id: 3,
    name: 'Unverified Email Spoofing',
    operation: 'create',
    path: '/projects/proj_unverified_03',
    actor: { uid: 'user_alice', emailVerified: false },
    payload: {
      ownerId: 'user_alice',
      name: 'Hemligt projekt',
      description: '',
      archived: false,
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Verified Users Mandate (request.auth.token.email_verified == true)',
  },
  {
    id: 4,
    name: 'Path ID Poisoning (Invalid Chars / Oversized ID)',
    operation: 'create',
    path: `/clips/${'a'.repeat(160)}`,
    actor: { uid: 'user_alice', emailVerified: true },
    payload: VALID_CLIP_BASE,
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 3 (Path Variable Hardening: isValidId(clipId))',
  },
  {
    id: 5,
    name: 'Orphaned or Cross-Tenant Project Reference',
    operation: 'create',
    path: '/clips/clip_orphan_05',
    actor: { uid: 'user_alice', emailVerified: true },
    payload: { ...VALID_CLIP_BASE, projectId: 'proj_owned_by_bob' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Global Consistency Invariant (exists & get project ownerId check)',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/clips/clip_time_06',
    actor: { uid: 'user_alice', emailVerified: true },
    payload: { ...VALID_CLIP_BASE, createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Temporal Integrity (incoming().createdAt == request.time)',
  },
  {
    id: 7,
    name: 'Immutable Field Tampering on Update',
    operation: 'update',
    path: '/clips/clip_existing_07',
    actor: { uid: 'user_alice', emailVerified: true },
    payload: { ...VALID_CLIP_BASE, ownerId: 'user_bob' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Immortal Field Rule & Action affectedKeys().hasOnly(...)',
  },
  {
    id: 8,
    name: 'Unbounded Tag Array (16 tags)',
    operation: 'create',
    path: '/clips/clip_tags_08',
    actor: { uid: 'user_alice', emailVerified: true },
    payload: {
      ...VALID_CLIP_BASE,
      tags: Array.from({ length: 16 }, (_, i) => `tag_${i}`),
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 5 (Total Array Guarding: tags.size() <= 15)',
  },
  {
    id: 9,
    name: 'Value Poisoning (Invalid Rating Enum & Negative File Size)',
    operation: 'update',
    path: '/clips/clip_existing_09',
    actor: { uid: 'user_alice', emailVerified: true },
    payload: { ...VALID_CLIP_BASE, rating: 'super_admin', fileSizeMb: -100 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2 (isValidClip wrapped on allow update)',
  },
  {
    id: 10,
    name: 'Oversized Notes Payload (> 4000 chars)',
    operation: 'update',
    path: '/clips/clip_existing_10',
    actor: { uid: 'user_alice', emailVerified: true },
    payload: { ...VALID_CLIP_BASE, notes: 'x'.repeat(4500) },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Mandatory Size Enforcements (data.notes.size() <= 4000)',
  },
  {
    id: 11,
    name: 'Unscoped Collection Scraping (list without ownerId filter)',
    operation: 'list',
    path: '/clips',
    actor: { uid: 'user_alice', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 8 (Secure List Queries: resource.data.ownerId == request.auth.uid)',
  },
  {
    id: 12,
    name: 'Cross-User Preferences Read/Write',
    operation: 'get',
    path: '/users/user_bob/settings/preferences',
    actor: { uid: 'user_alice', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 6 (Strict Owner Isolation: isOwner(userId))',
  },
];

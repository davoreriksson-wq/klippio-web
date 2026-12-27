/**
 * Phase 0 Security Test Specification for Klippio Firestore Rules.
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected (PERMISSION_DENIED)
 * and legitimate owner-scoped operations succeed.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity spoofing on klippio_projects create',
    path: '/klippio_projects/proj_spoof',
    operation: 'create',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { ownerId: 'victim_uid', name: 'Spoofed', description: '', roles: [], generalTech: {} },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow field injection on klippio_projects create',
    path: '/klippio_projects/proj_shadow',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', name: 'Valid', description: '', roles: [], generalTech: {}, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Orphaned klippio_logs create referencing non-owned projectId',
    path: '/klippio_logs/log_orphan',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', projectId: 'proj_owned_by_b', title: 'Clip 1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified email write rejected',
    path: '/klippio_projects/proj_unverified',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: false },
    payload: { ownerId: 'user_a', name: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Invalid path document ID rejected',
    path: '/klippio_projects/bad$id',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', name: 'Bad ID' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Roles array exceeding max 25 items rejected',
    path: '/klippio_projects/proj_roles_overflow',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', name: 'Overflow', roles: new Array(26).fill({ id: 'r1', role: 'DP', name: 'A' }) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow key inside nested tech map rejected',
    path: '/klippio_logs/log_shadow_tech',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', projectId: 'proj_a', tech: { injected: 'bad' } },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invalid rating enum on klippio_logs update rejected',
    path: '/klippio_logs/log_a',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { rating: 'hacked_rating' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable projectId/ownerId/createdAt tampering rejected',
    path: '/klippio_logs/log_a',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { projectId: 'proj_other', ownerId: 'user_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client-forged timestamp rejected',
    path: '/klippio_projects/proj_forged_time',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', name: 'Forged', createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Cross-user read or unfiltered list scrape rejected',
    path: '/klippio_logs/log_owned_by_b',
    operation: 'get',
    auth: { uid: 'user_a', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-user delete rejected',
    path: '/klippio_projects/proj_owned_by_b',
    operation: 'delete',
    auth: { uid: 'user_a', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];

# Klippio — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Ownership Isolation**: Every `FilmProject` (`/projects/{projectId}`), `FilmClip` (`/clips/{clipId}`), and `UserPreferences` (`/users/{userId}/settings/preferences`) belongs exclusively to a single authenticated user (`ownerId == request.auth.uid`). No cross-user reads, queries, updates, or deletes are permitted.
2. **Verified Identity on Writes**: All create, update, and delete operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity**: A `FilmClip` with a non-empty `projectId` MUST reference an existing `/projects/{projectId}` document whose `ownerId == request.auth.uid`.
4. **Immutable Provenance**: `ownerId` and `createdAt` can NEVER be altered after document creation.
5. **Server-Authoritative Temporal Integrity**: `createdAt` must equal `request.time` on creation; `updatedAt` must equal `request.time` on creation and every update.
6. **Zero Shadow Fields & Bounded Volumes**: Every document enforces exact key allowlists (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update), strict string `.size()` ceilings, bounded tag lists (`<= 15` items, element `<= 40` chars), and alphanumeric document ID regex validation (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).
7. **Zero PII Storage**: User preferences under `/users/{userId}/settings/preferences` store only camera defaults (`defaultCamera`, `defaultLens`, `defaultResolution`, `defaultFps`, `defaultCodec`) and no email/phone/address PII.
8. **Secure List Queries**: `allow list` on `/clips` and `/projects` explicitly evaluates `resource.data.ownerId == request.auth.uid`, rejecting unscoped queries server-side.

---

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Yield `PERMISSION_DENIED`)

1. **Identity Spoofing on Clip Create**: Authenticated as `userA`, attempt to create `/clips/clip_1` with `ownerId: "userB"`.
2. **Shadow / Ghost Field Injection**: Attempt to create `/clips/clip_2` with all valid fields plus an extra `"isAdmin": true` or `"verified": true`.
3. **Unverified Email Spoofing**: Authenticated with `email_verified: false`, attempt to create `/projects/proj_1`.
4. **Path ID Poisoning**: Attempt to create `/clips/../../admin$poison` or a 200-character document ID.
5. **Orphaned / Cross-Tenant Project Reference**: Authenticated as `userA`, attempt to create `/clips/clip_3` with `projectId: "proj_owned_by_userB"`.
6. **Client Timestamp Forgery**: Attempt to create `/clips/clip_4` with a backdated client timestamp (`createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`).
7. **Immutable Field Tampering**: On update to `/clips/clip_valid`, attempt to modify `ownerId` or `createdAt`.
8. **Unbounded Tag Array (Denial of Wallet)**: Attempt to create `/clips/clip_5` with 16 tags (exceeds max 15) or a tag of 100 characters (exceeds max 40).
9. **Value Poisoning on Update**: Attempt to update `rating` to `"invalid_enum"` or `fileSizeMb` to `-50` or `"not_a_number"`.
10. **Oversized Notes Payload**: Attempt to update `notes` with a 5000-character string (exceeds max 4000).
11. **Unscoped Collection Scraping (`list`)**: Authenticated as `userA`, execute `getDocs(collection(db, 'clips'))` without `where('ownerId', '==', 'userA')`.
12. **Cross-User Preferences Access**: Authenticated as `userA`, attempt `get` or `write` on `/users/userB/settings/preferences` or `/users/userA/settings/arbitraryDoc`.

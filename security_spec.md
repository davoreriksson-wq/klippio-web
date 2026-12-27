# Klippio Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/klippio_projects/{projectId}` and `/klippio_logs/{logId}` (plus legacy `/projects/{projectId}`, `/clips/{clipId}`, and `/users/{userId}/settings/preferences`) has an immutable `ownerId` strictly equal to `request.auth.uid`.
2. **Relational Integrity**: Every `/klippio_logs/{logId}` must reference a valid `projectId` whose parent document exists in `/klippio_projects/{projectId}` and has `ownerId == request.auth.uid`. `projectId` is immutable after creation.
3. **Verified Writes Only**: All create, update, and delete operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on create; `createdAt` is immutable and `updatedAt == request.time` on update.
5. **Bounded Types & Strict Keys**: Every map (`generalTech`, `tech`, `roles[0]`) and root document enforces `hasAll(...)` and `hasOnly(...)`. Every string has an explicit `.size()` upper bound. `roles` is strictly bounded to `<= 25` entries.
6. **Zero Client Query Trust**: Every `allow list` rule enforces `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Create**: Creating `/klippio_projects/proj_1` with `ownerId: "victim_uid"` while signed in as `"attacker_uid"`.
2. **Shadow Field Injection**: Creating `/klippio_projects/proj_2` with valid fields plus ghost key `isAdmin: true`.
3. **Orphaned Log Creation**: Creating `/klippio_logs/log_1` referencing a nonexistent or other user's `projectId`.
4. **Unverified Email Write**: Creating `/klippio_projects/proj_3` with `email_verified: false`.
5. **Path ID Poisoning**: Creating `/klippio_projects/` with a 200-char or invalid-character document ID (`"../bad$id"`).
6. **Unbounded Roles Array**: Creating `/klippio_projects/proj_4` with 26 items in `roles`.
7. **Shadow Key Inside Nested Tech Map**: Creating `/klippio_logs/log_2` with an unknown key `tech.secretKey = "x"`.
8. **Value Poisoning on Update**: Updating `/klippio_logs/log_1` with `rating: "invalid_status"` or `notes` > 8000 chars.
9. **Immutable Field Tampering**: Updating `/klippio_logs/log_1` to change `ownerId`, `projectId`, or `createdAt`.
10. **Client-Forged Timestamp**: Creating `/klippio_projects/proj_5` with client-supplied `createdAt` != `request.time`.
11. **Cross-User Read / Scrape**: Listing `/klippio_logs` without `where('ownerId', '==', auth.uid)` or getting another user's `/klippio_projects/{id}`.
12. **Cross-User Delete**: Deleting another user's `/klippio_projects/{id}` or `/klippio_logs/{id}`.

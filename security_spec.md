# InternPilot AI — Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every `/users/{userId}` document and all user subcollections (`profile`, `resumes`, `applications`, `matches`, `notifications`, `settings`) are readable and writable solely by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Verified Email Requirement**: All database writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Identity & Creation Timestamps**: `uid`, `discoveredByUid`, `checkedByUid`, and `createdAt` cannot be modified after document creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **No Shadow Fields or Oversized Payloads**: Every `create` validates `hasAll` and `hasOnly` keys; every `update` validates `affectedKeys().hasOnly(...)`; every string and array enforces explicit upper bounds.
5. **Catalog Attribution Integrity**: Shared `/internships/{internshipId}` and `/companies/{companyId}` documents can be created only when `discoveredByUid == request.auth.uid` (or `checkedByUid == request.auth.uid`), and updated/deleted only by their creator.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: Anonymous client attempts `get /users/u1/profile/main`.
2. **Cross-User PII Read**: Authenticated `u2` attempts `get /users/u1/profile/main` or `list /users/u1/applications`.
3. **Shadow Field Injection on Profile**: `u1` creates `/users/u1/profile/main` with extra field `isAdmin: true`.
4. **UID Spoofing on Application**: `u2` creates `/users/u2/applications/app1` with `uid: "u1"`.
5. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to write `/users/u1/profile/main`.
6. **ID Poisoning**: Client attempts to create `/internships/` with a 300-character ID containing `$` or `/` characters.
7. **Timestamp Forgery**: Client creates `/users/u1/applications/app1` with backdated `createdAt` not equal to `request.time`.
8. **Immutable Field Tampering**: `u1` updates `/users/u1/applications/app1` trying to alter `createdAt` or `internshipId`.
9. **Array Overflow (Denial of Wallet)**: `u1` writes `/users/u1/profile/main` with `skills` array containing 100 items (limit 40).
10. **Invalid Enum Status**: `u1` writes `/users/u1/applications/app1` with `status: "HiredByAdmin"`.
11. **Non-Owner Internship Tampering**: `u2` tries to update or delete `/internships/intern1` created by `u1`.
12. **Stipend / Type Poisoning**: `u1` creates `/internships/intern2` with `stipendAmount: "free"` (string instead of integer) or `stipendType: "Guaranteed"`.

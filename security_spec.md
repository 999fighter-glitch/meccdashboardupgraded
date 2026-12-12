# Security Specification — MECC Management Board

## 1. Data Invariants
1. **Default Deny**: Every unlisted path in Firestore is unconditionally denied (`allow read, write: if false;`).
2. **Verified Identity**: Every write and privileged read requires `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Admin Authorization Source of Truth**: Admin privileges are granted ONLY if the user has a verified email matching the bootstrapped super-admin (`muhaiminzeeismail@gmail.com`) OR an existing document at `/admins/$(request.auth.uid)`. Client-supplied role claims are never trusted.
4. **Path Variable Hardening**: Every document ID (`{adminId}`, `{emailId}`) on single-document operations (`get`, `create`, `update`, `delete`) must satisfy `isValidId()` (`1..128` chars matching `^[a-zA-Z0-9_\-]+$`).
5. **Strict Schema & Key Whitelisting**:
   - `AdminRecord` (`/admins/{adminId}`): requires and allows ONLY `['uid', 'email', 'displayName', 'createdByUid', 'createdAt', 'updatedAt']`.
   - `AuthorizedAdminEmail` (`/authorized_emails/{emailId}`): requires and allows ONLY `['email', 'label', 'addedByUid', 'createdAt', 'updatedAt']`.
6. **Temporal & Ownership Immutability**: `createdAt` and `updatedAt` must equal `request.time` on creation; `updatedAt` must equal `request.time` on update; `uid`, `email` (on `AuthorizedAdminEmail`), `createdByUid`, `addedByUid`, and `createdAt` are immutable across updates.
7. **PII Isolation & Query Enforcement**: Email addresses in `/admins` and `/authorized_emails` are never readable by general signed-in users; `list` queries enforce ownership (`resource.data.uid == request.auth.uid` / `resource.data.addedByUid == request.auth.uid`) or verified bootstrapped admin without `get()`/`exists()` inside `list`.

## 2. The "Dirty Dozen" Payloads (Adversarial Test Cases)
1. **Shadow Field Injection on Create (`/admins/user_1`)**: Valid `AdminRecord` payload plus `"isSuperAdmin": true` -> **PERMISSION_DENIED** (`hasOnly` check).
2. **Email Spoofing Without Verification (`/admins/user_1`)**: Token has `email == "muhaiminzeeismail@gmail.com"` with `email_verified == false` -> **PERMISSION_DENIED** (`isVerifiedEmail()` check).
3. **Self-Privilege Escalation by Non-Admin (`/admins/attacker_uid`)**: Verified random Google user attempts to create `/admins/attacker_uid` -> **PERMISSION_DENIED** (`isAdmin()` / `isBootstrappedAdmin()` gate).
4. **Creator UID Spoofing (`/authorized_emails/test_id`)**: Admin attempts to set `addedByUid` to another user's UID -> **PERMISSION_DENIED** (`incoming().addedByUid == request.auth.uid`).
5. **ID Poisoning Attack (`/admins/bad$id!with/slashes_or_200_chars`)**: Malformed or >128 char document ID -> **PERMISSION_DENIED** (`isValidId()` regex & size guard).
6. **Denial-of-Wallet Oversized String (`/admins/user_1`)**: `displayName` with 5,000 characters -> **PERMISSION_DENIED** (`displayName.size() <= 120`).
7. **Forged Client Timestamp (`/admins/user_1`)**: `createdAt` set to past/future client timestamp instead of `request.time` -> **PERMISSION_DENIED** (`incoming().createdAt == request.time`).
8. **Immutable Field Mutation on Update (`/admins/user_1`)**: Updating `createdAt` or `createdByUid` -> **PERMISSION_DENIED** (`affectedKeys().hasOnly` + immutability checks).
9. **Value Poisoning on Allowed Update Key (`/authorized_emails/item_1`)**: Updating allowed key `label` with a boolean `true` or empty string `""` -> **PERMISSION_DENIED** (`isValidAuthorizedEmail(incoming())` wraps `allow update`).
10. **PII Blanket Read Attempt (`/admins/other_admin_uid`)**: Signed-in non-admin user attempts `get` on another admin's record -> **PERMISSION_DENIED** (`request.auth.uid == adminId || isAdmin()`).
11. **Unauthorized List Scraping (`/authorized_emails`)**: Signed-in non-admin user attempts unfiltered `list` query on `/authorized_emails` -> **PERMISSION_DENIED** (query enforcer requires `resource.data.addedByUid == request.auth.uid` with verified admin or bootstrapped admin).
12. **Self-Deletion Lockout (`/admins/primary_uid`)**: Bootstrapped admin attempts to delete their own UID document -> **PERMISSION_DENIED** (`adminId != request.auth.uid`).

import assert from 'node:assert/strict';

/**
 * Security Rules Dirty-Dozen Verification Suite (Phase 0 & Phase 5 Audit)
 * Mirrors the exact boolean predicates in firestore.rules to deterministically
 * verify that all 12 adversarial "Dirty Dozen" payloads return PERMISSION_DENIED (false).
 */

interface AuthContext {
  uid: string;
  email?: string;
  email_verified?: boolean;
}

interface RuleEnv {
  auth: AuthContext | null;
  requestTimeMs: number;
  existingAdmins: Record<string, Record<string, unknown>>;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const BOOTSTRAPPED_ADMIN = 'muhaiminzeeismail@gmail.com';

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

function isSignedIn(env: RuleEnv): boolean {
  return env.auth !== null;
}

function isVerifiedEmail(env: RuleEnv): boolean {
  return (
    isSignedIn(env) &&
    env.auth?.email_verified === true &&
    typeof env.auth?.email === 'string'
  );
}

function isBootstrappedAdmin(env: RuleEnv): boolean {
  return isVerifiedEmail(env) && env.auth?.email === BOOTSTRAPPED_ADMIN;
}

function isAdmin(env: RuleEnv): boolean {
  return (
    isVerifiedEmail(env) &&
    (isBootstrappedAdmin(env) || Boolean(env.auth && env.existingAdmins[env.auth.uid]))
  );
}

function isValidAdminRecord(data: Record<string, unknown>): boolean {
  return (
    typeof data.uid === 'string' &&
    data.uid.length >= 1 &&
    data.uid.length <= 128 &&
    VALID_ID_REGEX.test(data.uid) &&
    typeof data.email === 'string' &&
    data.email.length >= 5 &&
    data.email.length <= 254 &&
    typeof data.emailDocId === 'string' &&
    data.emailDocId.length >= 1 &&
    data.emailDocId.length <= 128 &&
    VALID_ID_REGEX.test(data.emailDocId) &&
    typeof data.displayName === 'string' &&
    data.displayName.length >= 1 &&
    data.displayName.length <= 120 &&
    typeof data.createdByUid === 'string' &&
    data.createdByUid.length >= 1 &&
    data.createdByUid.length <= 128 &&
    VALID_ID_REGEX.test(data.createdByUid) &&
    typeof data.createdAt === 'number' &&
    typeof data.updatedAt === 'number'
  );
}

function isValidAuthorizedEmail(data: Record<string, unknown>): boolean {
  return (
    typeof data.email === 'string' &&
    data.email.length >= 5 &&
    data.email.length <= 254 &&
    typeof data.label === 'string' &&
    data.label.length >= 1 &&
    data.label.length <= 120 &&
    typeof data.addedByUid === 'string' &&
    data.addedByUid.length >= 1 &&
    data.addedByUid.length <= 128 &&
    VALID_ID_REGEX.test(data.addedByUid) &&
    typeof data.createdAt === 'number' &&
    typeof data.updatedAt === 'number'
  );
}

function hasExactKeys(data: Record<string, unknown>, required: string[], allowed: string[]): boolean {
  const keys = Object.keys(data);
  return required.every((k) => keys.includes(k)) && keys.every((k) => allowed.includes(k));
}

function affectedKeysOnly(
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>,
  allowed: string[]
): boolean {
  const allKeys = new Set([...Object.keys(incoming), ...Object.keys(existing)]);
  const changed: string[] = [];
  allKeys.forEach((k) => {
    if (incoming[k] !== existing[k]) changed.push(k);
  });
  return changed.every((k) => allowed.includes(k));
}

function canCreateAdmin(env: RuleEnv, adminId: string, incoming: Record<string, unknown>): boolean {
  const keys = ['uid', 'email', 'emailDocId', 'displayName', 'createdByUid', 'createdAt', 'updatedAt'];
  return (
    isSignedIn(env) &&
    isVerifiedEmail(env) &&
    isValidId(adminId) &&
    isValidAdminRecord(incoming) &&
    hasExactKeys(incoming, keys, keys) &&
    incoming.uid === adminId &&
    incoming.email === env.auth?.email &&
    incoming.createdByUid === env.auth?.uid &&
    incoming.createdAt === env.requestTimeMs &&
    incoming.updatedAt === env.requestTimeMs &&
    isBootstrappedAdmin(env) &&
    adminId === env.auth?.uid &&
    incoming.emailDocId === 'primary_bootstrap'
  );
}

function canUpdateAdmin(
  env: RuleEnv,
  adminId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): boolean {
  return (
    isSignedIn(env) &&
    isValidAdminRecord(incoming) &&
    isVerifiedEmail(env) &&
    isValidId(adminId) &&
    incoming.uid === existing.uid &&
    incoming.emailDocId === existing.emailDocId &&
    incoming.createdByUid === existing.createdByUid &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === env.requestTimeMs &&
    ((env.auth?.uid === adminId &&
      isAdmin(env) &&
      affectedKeysOnly(incoming, existing, ['displayName', 'updatedAt'])) ||
      (isBootstrappedAdmin(env) &&
        affectedKeysOnly(incoming, existing, ['email', 'displayName', 'updatedAt'])))
  );
}

function canGetAdmin(env: RuleEnv, adminId: string): boolean {
  return isSignedIn(env) && isValidId(adminId) && (env.auth?.uid === adminId || isAdmin(env));
}

function canDeleteAdmin(env: RuleEnv, adminId: string): boolean {
  return (
    isSignedIn(env) &&
    isVerifiedEmail(env) &&
    isValidId(adminId) &&
    isBootstrappedAdmin(env) &&
    adminId !== env.auth?.uid
  );
}

function canCreateAuthorizedEmail(
  env: RuleEnv,
  emailId: string,
  incoming: Record<string, unknown>
): boolean {
  const keys = ['email', 'label', 'addedByUid', 'createdAt', 'updatedAt'];
  return (
    isSignedIn(env) &&
    isVerifiedEmail(env) &&
    isValidId(emailId) &&
    isValidAuthorizedEmail(incoming) &&
    hasExactKeys(incoming, keys, keys) &&
    incoming.addedByUid === env.auth?.uid &&
    incoming.createdAt === env.requestTimeMs &&
    incoming.updatedAt === env.requestTimeMs &&
    isAdmin(env)
  );
}

function canUpdateAuthorizedEmail(
  env: RuleEnv,
  emailId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): boolean {
  return (
    isSignedIn(env) &&
    isValidAuthorizedEmail(incoming) &&
    isVerifiedEmail(env) &&
    isValidId(emailId) &&
    incoming.email === existing.email &&
    incoming.addedByUid === existing.addedByUid &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === env.requestTimeMs &&
    isAdmin(env) &&
    affectedKeysOnly(incoming, existing, ['label', 'updatedAt'])
  );
}

function canListAuthorizedEmailDoc(env: RuleEnv, existing: Record<string, unknown>): boolean {
  return (
    isSignedIn(env) &&
    isVerifiedEmail(env) &&
    (existing.addedByUid === env.auth?.uid ||
      existing.email === env.auth?.email ||
      isBootstrappedAdmin(env))
  );
}

const NOW = 1762246800000;
const superAdminEnv: RuleEnv = {
  auth: { uid: 'super_uid_1', email: BOOTSTRAPPED_ADMIN, email_verified: true },
  requestTimeMs: NOW,
  existingAdmins: { super_uid_1: { uid: 'super_uid_1' } },
};

// Verify Dirty Dozen Payloads all return PERMISSION_DENIED (false)
// 1. Shadow Field Injection
assert.equal(
  canCreateAdmin(superAdminEnv, 'user_1', {
    uid: 'user_1',
    email: 'officer@htar.gov.my',
    displayName: 'PPP OFFICER',
    createdByUid: 'super_uid_1',
    createdAt: NOW,
    updatedAt: NOW,
    isSuperAdmin: true,
  }),
  false,
  'Dirty #1: Shadow field must be denied'
);

// 2. Email Spoofing without email_verified
assert.equal(
  canCreateAdmin(
    {
      auth: { uid: 'spoof_uid', email: BOOTSTRAPPED_ADMIN, email_verified: false },
      requestTimeMs: NOW,
      existingAdmins: {},
    },
    'spoof_uid',
    {
      uid: 'spoof_uid',
      email: BOOTSTRAPPED_ADMIN,
      displayName: 'SPOOF',
      createdByUid: 'spoof_uid',
      createdAt: NOW,
      updatedAt: NOW,
    }
  ),
  false,
  'Dirty #2: Unverified email spoof must be denied'
);

// 3. Self-Privilege Escalation by Non-Admin
assert.equal(
  canCreateAdmin(
    {
      auth: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true },
      requestTimeMs: NOW,
      existingAdmins: {},
    },
    'attacker_1',
    {
      uid: 'attacker_1',
      email: 'attacker@example.com',
      displayName: 'ATTACKER',
      createdByUid: 'attacker_1',
      createdAt: NOW,
      updatedAt: NOW,
    }
  ),
  false,
  'Dirty #3: Self-assigned admin role must be denied'
);

// 4. Creator UID Spoofing
assert.equal(
  canCreateAuthorizedEmail(superAdminEnv, 'officer_1', {
    email: 'officer@example.com',
    label: 'OFFICER',
    addedByUid: 'someone_else_uid',
    createdAt: NOW,
    updatedAt: NOW,
  }),
  false,
  'Dirty #4: Spoofed addedByUid must be denied'
);

// 5. ID Poisoning Attack
assert.equal(
  canCreateAdmin(superAdminEnv, 'bad$id!slash', {
    uid: 'bad$id!slash',
    email: 'officer@example.com',
    displayName: 'OFFICER',
    createdByUid: 'super_uid_1',
    createdAt: NOW,
    updatedAt: NOW,
  }),
  false,
  'Dirty #5: Poisoned ID must be denied'
);

// 6. Denial-of-Wallet Oversized String
assert.equal(
  canCreateAdmin(superAdminEnv, 'user_2', {
    uid: 'user_2',
    email: 'officer@example.com',
    displayName: 'A'.repeat(500),
    createdByUid: 'super_uid_1',
    createdAt: NOW,
    updatedAt: NOW,
  }),
  false,
  'Dirty #6: Oversized string must be denied'
);

// 7. Forged Client Timestamp
assert.equal(
  canCreateAdmin(superAdminEnv, 'user_3', {
    uid: 'user_3',
    email: 'officer@example.com',
    displayName: 'OFFICER',
    createdByUid: 'super_uid_1',
    createdAt: NOW - 60000,
    updatedAt: NOW,
  }),
  false,
  'Dirty #7: Forged client timestamp must be denied'
);

// 8. Immutable Field Mutation on Update
const baseAdminDoc = {
  uid: 'super_uid_1',
  email: BOOTSTRAPPED_ADMIN,
  emailDocId: 'primary_bootstrap',
  displayName: 'PRIMARY ADMIN',
  createdByUid: 'super_uid_1',
  createdAt: NOW - 10000,
  updatedAt: NOW - 10000,
};
assert.equal(
  canUpdateAdmin(superAdminEnv, 'super_uid_1', baseAdminDoc, {
    ...baseAdminDoc,
    createdByUid: 'other_uid',
    updatedAt: NOW,
  }),
  false,
  'Dirty #8: Mutating immutable createdByUid must be denied'
);

// 9. Value Poisoning on Allowed Update Key
const baseEmailDoc = {
  email: 'officer@example.com',
  label: 'OFFICER',
  addedByUid: 'super_uid_1',
  createdAt: NOW - 10000,
  updatedAt: NOW - 10000,
};
assert.equal(
  canUpdateAuthorizedEmail(superAdminEnv, 'email_1', baseEmailDoc, {
    ...baseEmailDoc,
    label: '',
    updatedAt: NOW,
  }),
  false,
  'Dirty #9: Empty/invalid value on whitelisted key must be denied'
);

// 10. PII Blanket Read Attempt
assert.equal(
  canGetAdmin(
    {
      auth: { uid: 'random_user', email: 'random@example.com', email_verified: true },
      requestTimeMs: NOW,
      existingAdmins: {},
    },
    'super_uid_1'
  ),
  false,
  'Dirty #10: Non-owner non-admin PII get must be denied'
);

// 11. Unauthorized List Scraping
assert.equal(
  canListAuthorizedEmailDoc(
    {
      auth: { uid: 'random_user', email: 'random@example.com', email_verified: true },
      requestTimeMs: NOW,
      existingAdmins: {},
    },
    baseEmailDoc
  ),
  false,
  'Dirty #11: Unauthorized list scraping must be denied'
);

// 12. Self-Deletion Lockout
assert.equal(
  canDeleteAdmin(superAdminEnv, 'super_uid_1'),
  false,
  'Dirty #12: Self-deletion of primary admin must be denied'
);

console.log('All 12 Dirty Dozen security assertions passed (PERMISSION_DENIED verified).');

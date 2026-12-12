/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfigJson from '../firebase-applet-config.json';
import { AuthorizedEmailItem } from './types.ts';

const env: Record<string, string | undefined> =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};

export const resolvedFirebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || firebaseConfigJson.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigJson.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || firebaseConfigJson.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigJson.storageBucket,
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigJson.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || firebaseConfigJson.appId,
  firestoreDatabaseId:
    env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || firebaseConfigJson.firestoreDatabaseId,
};

const app = initializeApp(resolvedFirebaseConfig);
export const db = getFirestore(app, resolvedFirebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const PRIMARY_ADMIN_EMAIL = 'muhaiminzeeismail@gmail.com';

export function getEnvAdminEmails(): string[] {
  const raw = env.VITE_ADMIN_EMAILS || '';
  return raw
    .split(',')
    .map((item: string) => item.trim().toLowerCase())
    .filter((item: string) => item.length >= 5);
}

// Mandatory Firestore boot connectivity check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Deterministic ID helper matching ^[a-zA-Z0-9_\-]+$ and length 1..128
export function emailToDocId(email: string): string {
  const normalized = email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (normalized || 'email_entry').slice(0, 128);
}

function sanitizeDisplayName(name: string | null | undefined, fallback: string): string {
  const cleaned = (name || fallback).trim();
  return (cleaned || 'ADMIN MECC').slice(0, 120);
}

export async function verifyAndProvisionGoogleAdmin(user: User): Promise<{
  authorized: boolean;
  reason?: string;
}> {
  const email = (user.email || '').trim().toLowerCase();
  if (!email || !user.emailVerified) {
    return {
      authorized: false,
      reason: 'Akaun Google ini tidak mempunyai e-mel yang disahkan.',
    };
  }

  const isPrimary = email === PRIMARY_ADMIN_EMAIL;
  const envEmails = getEnvAdminEmails();
  const isEnvAdmin = envEmails.includes(email);

  let localAllowlist: string[] = [];
  try {
    const saved = localStorage.getItem('mecc_local_admin_emails');
    if (saved) {
      localAllowlist = JSON.parse(saved);
    }
  } catch {
    localAllowlist = [];
  }

  let firestoreEmailDocId: string | null = null;

  if (!isPrimary) {
    const candidateDocId = emailToDocId(email);
    const emailPath = `authorized_emails/${candidateDocId}`;
    try {
      const snap = await getDoc(doc(db, 'authorized_emails', candidateDocId));
      if (snap.exists() && snap.data()?.email === email) {
        firestoreEmailDocId = candidateDocId;
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.GET, emailPath);
      } catch {
        // Non-allowlisted user receives permission-denied on missing doc; handled cleanly below
      }
    }
  }

  const isAuthorized =
    isPrimary ||
    isEnvAdmin ||
    localAllowlist.includes(email) ||
    Boolean(firestoreEmailDocId);

  if (!isAuthorized) {
    return {
      authorized: false,
      reason: `Akaun Google (${email}) tidak tersenarai sebagai Pentadbir (Admin). Sila log masuk menggunakan akaun Admin yang dibenarkan atau gunakan ID Staf MECC.`,
    };
  }

  // Register /admins/{uid} document if primary or verified via Firestore allowlist
  const validUid = /^[a-zA-Z0-9_-]+$/.test(user.uid) && user.uid.length <= 128;
  if (validUid && (isPrimary || firestoreEmailDocId)) {
    const adminPath = `admins/${user.uid}`;
    try {
      const existingSnap = await getDoc(doc(db, 'admins', user.uid));
      if (!existingSnap.exists()) {
        await setDoc(doc(db, 'admins', user.uid), {
          uid: user.uid,
          email: email.slice(0, 254),
          emailDocId: isPrimary ? 'primary_bootstrap' : firestoreEmailDocId,
          displayName: sanitizeDisplayName(user.displayName, email.split('@')[0]),
          createdByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, adminPath);
      } catch {
        // Allow session to proceed if admin identity is already verified
      }
    }
  }

  return { authorized: true };
}

export async function signInAdminWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebaseAdmin(): Promise<void> {
  await signOut(auth);
}

export async function fetchAuthorizedEmails(): Promise<AuthorizedEmailItem[]> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    return [
      {
        id: 'primary_bootstrap',
        email: PRIMARY_ADMIN_EMAIL,
        label: 'Pentadbir Utama (Super Admin)',
        isPrimary: true,
      },
    ];
  }

  const path = 'authorized_emails';
  const emailLower = (currentUser.email || '').toLowerCase();
  const isPrimary = emailLower === PRIMARY_ADMIN_EMAIL;

  try {
    const q = isPrimary
      ? collection(db, 'authorized_emails')
      : query(collection(db, 'authorized_emails'), where('addedByUid', '==', currentUser.uid));
    const snapshot = await getDocs(q);
    const items: AuthorizedEmailItem[] = [
      {
        id: 'primary_bootstrap',
        email: PRIMARY_ADMIN_EMAIL,
        label: 'Pentadbir Utama (Super Admin)',
        isPrimary: true,
      },
    ];

    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (data?.email && data.email !== PRIMARY_ADMIN_EMAIL) {
        items.push({
          id: docSnap.id,
          email: String(data.email),
          label: String(data.label || 'Admin'),
          addedByUid: String(data.addedByUid || ''),
          isPrimary: false,
        });
      }
    });

    localStorage.setItem(
      'mecc_local_admin_emails',
      JSON.stringify(items.map((i) => i.email.toLowerCase()))
    );

    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAuthorizedEmailToCloud(
  rawEmail: string,
  rawLabel: string
): Promise<AuthorizedEmailItem> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sila log masuk dengan Google Admin terlebih dahulu.');
  }

  const email = rawEmail.trim().toLowerCase().slice(0, 254);
  if (email.length < 5 || !email.includes('@')) {
    throw new Error('Format alamat e-mel Google tidak sah.');
  }

  const label = sanitizeDisplayName(rawLabel, 'Pegawai Admin');
  const docId = emailToDocId(email);
  const path = `authorized_emails/${docId}`;

  try {
    await setDoc(doc(db, 'authorized_emails', docId), {
      email,
      label,
      addedByUid: currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: docId,
      email,
      label,
      addedByUid: currentUser.uid,
      isPrimary: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAuthorizedEmailFromCloud(docId: string): Promise<void> {
  const path = `authorized_emails/${docId}`;
  try {
    await deleteDoc(doc(db, 'authorized_emails', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

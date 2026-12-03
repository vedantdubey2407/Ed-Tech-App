// Verify a Firebase ID token without a service account, using Google's
// published signing keys, then read the user's role from Firestore with the
// user's own token (firestore.rules let users read their own profile).
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { UploadDenied } from './uploadPolicy.js';

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

export const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'ed-tech-app-d4d5d';
export const APP_NAMESPACE = process.env.FIREBASE_APP_ID || '1:1065131513312:web:54f57665182606841dc785';

export async function verifyIdToken(idToken) {
  if (!idToken) throw new UploadDenied('Sign in to upload files.', 401);
  try {
    const { payload } = await jwtVerify(idToken, JWKS, {
      issuer: `https://securetoken.google.com/${PROJECT_ID}`,
      audience: PROJECT_ID,
      algorithms: ['RS256'],
    });
    if (!payload.sub) throw new Error('no subject');
    return { uid: payload.sub, email: payload.email ?? null };
  } catch {
    throw new UploadDenied('Your session has expired. Sign in again.', 401);
  }
}

export async function fetchRole(uid, idToken) {
  const url =
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/` +
    `artifacts/${encodeURIComponent(APP_NAMESPACE)}/users/${encodeURIComponent(uid)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${idToken}` } });
  if (!res.ok) return 'student';
  const doc = await res.json();
  return doc.fields?.role?.stringValue === 'instructor' ? 'instructor' : 'student';
}

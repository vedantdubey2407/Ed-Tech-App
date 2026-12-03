/**
 * Runtime configuration.
 *
 * VITE_DATA_MODE=demo runs the whole app against a local, in-browser
 * sample dataset (no Firebase project needed). Anything else uses Firebase.
 *
 * Firebase web config values are not secrets (they identify the project;
 * access is enforced by firestore.rules / storage.rules), but they live in
 * .env so each deployment can point at its own project. The fallback keeps
 * the original project working when no .env is present.
 */
const env = import.meta.env;

// Read directly (not via `env`) so Vite can replace it at build time and
// drop the unused backend from the bundle.
export const DATA_MODE = import.meta.env.VITE_DATA_MODE === 'demo' ? 'demo' : 'firebase';
export const IS_DEMO = DATA_MODE === 'demo';

// Where uploaded files (lecture videos, assignment submissions) are stored:
// "vercel-blob" (default; needs the app hosted on Vercel with a Blob store)
// or "firebase" (Firebase Storage; needs the Blaze plan).
export const FILE_STORAGE = import.meta.env.VITE_FILE_STORAGE === 'firebase' ? 'firebase' : 'vercel-blob';

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyA40Irs4WlY67hfMEX-Qsc92xTUCDpNF6g',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'ed-tech-app-d4d5d.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'ed-tech-app-d4d5d',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'ed-tech-app-d4d5d.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1065131513312',
  appId: env.VITE_FIREBASE_APP_ID || '1:1065131513312:web:54f57665182606841dc785',
};

/** Root namespace for all documents (kept from the original data model). */
export const APP_ROOT = `artifacts/${firebaseConfig.appId}`;

export const LIMITS = {
  submissionBytes: 25 * 1024 * 1024,
  videoBytes: 200 * 1024 * 1024, // must match api/_lib/uploadPolicy.js
  postChars: 2000,
  reviewChars: 1000,
};

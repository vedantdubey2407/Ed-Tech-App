// Firebase implementation of the document-store interface used by services.js.
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  sendPasswordResetEmail,
  updateProfile as fbUpdateProfile,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  collection,
  collectionGroup,
  getDoc as fsGetDoc,
  getDocs,
  addDoc as fsAddDoc,
  setDoc as fsSetDoc,
  updateDoc as fsUpdateDoc,
  deleteDoc as fsDeleteDoc,
  onSnapshot,
  query as fsQuery,
  where,
  orderBy,
  limit as fsLimit,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  writeBatch,
} from 'firebase/firestore';
import { firebaseConfig, APP_ROOT, FILE_STORAGE } from '../config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const full = (path) => `${APP_ROOT}/${path.join('/')}`;
const snapToObj = (s) => ({ id: s.id, _path: s.ref.path, ...s.data() });

function buildQuery(spec) {
  const base = spec.group ? collectionGroup(db, spec.group) : collection(db, full(spec.path));
  const parts = [];
  for (const [f, op, v] of spec.where ?? []) parts.push(where(f, op, v));
  if (spec.orderBy) parts.push(orderBy(spec.orderBy[0], spec.orderBy[1] ?? 'asc'));
  if (spec.limit) parts.push(fsLimit(spec.limit));
  return fsQuery(base, ...parts);
}

export const backend = {
  kind: 'firebase',
  serverTime: () => serverTimestamp(),
  arrayAdd: (v) => arrayUnion(v),
  arrayRemove: (v) => arrayRemove(v),

  // --- auth ---
  onAuthChange(cb) {
    return onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email, displayName: u.displayName } : null));
  },
  async signUp({ email, password, displayName }) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName) await fbUpdateProfile(cred.user, { displayName });
    return { uid: cred.user.uid, email: cred.user.email };
  },
  async signIn({ email, password }) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return { uid: cred.user.uid, email: cred.user.email };
  },
  signOut: () => fbSignOut(auth),
  resetPassword: (email) => sendPasswordResetEmail(auth, email),

  // --- documents ---
  async getDoc(path) {
    const s = await fsGetDoc(doc(db, full(path)));
    return s.exists() ? snapToObj(s) : null;
  },
  async query(spec) {
    const snap = await getDocs(buildQuery(spec));
    return snap.docs.map(snapToObj);
  },
  async addDoc(collectionPath, data) {
    const r = await fsAddDoc(collection(db, full(collectionPath)), data);
    return r.id;
  },
  setDoc: (path, data, { merge = false } = {}) => fsSetDoc(doc(db, full(path)), data, { merge }),
  updateDoc: (path, data) => fsUpdateDoc(doc(db, full(path)), data),
  deleteDoc: (path) => fsDeleteDoc(doc(db, full(path))),
  async setMany(entries) {
    // Firestore batches hold at most 500 writes.
    for (let i = 0; i < entries.length; i += 450) {
      const batch = writeBatch(db);
      for (const { path, data } of entries.slice(i, i + 450)) batch.set(doc(db, full(path)), data, { merge: true });
      await batch.commit();
    }
  },
  watchDoc(path, cb, onError) {
    return onSnapshot(doc(db, full(path)), (s) => cb(s.exists() ? snapToObj(s) : null), onError);
  },
  watchQuery(spec, cb, onError) {
    return onSnapshot(buildQuery(spec), (snap) => cb(snap.docs.map(snapToObj)), onError);
  },

  // --- files ---
  // Files go to Vercel Blob by default (see api/blob-upload.js). Firebase
  // Storage is kept as an option for projects on the Blaze plan.
  async upload(path, file, onProgress) {
    if (FILE_STORAGE === 'firebase') return uploadToFirebaseStorage(path, file, onProgress);
    const user = auth.currentUser;
    if (!user) throw Object.assign(new Error('Sign in to upload files.'), { code: 'upload/unauthenticated' });
    const idToken = await user.getIdToken();
    const { upload } = await import('@vercel/blob/client');
    try {
      const blob = await upload(path, file, {
        access: 'public',
        handleUploadUrl: '/api/blob-upload',
        clientPayload: JSON.stringify({ idToken }),
        contentType: file.type || 'application/octet-stream',
        multipart: file.size > 20 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => onProgress?.(percentage / 100),
      });
      return blob.url;
    } catch (err) {
      throw Object.assign(new Error(err?.message || 'Upload failed.'), { code: 'upload/failed', cause: err });
    }
  },
};

async function uploadToFirebaseStorage(path, file, onProgress) {
  const { getStorage, ref, uploadBytesResumable, getDownloadURL } = await import('firebase/storage');
  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(ref(getStorage(app), path), file, { contentType: file.type });
    task.on(
      'state_changed',
      (s) => onProgress?.(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0),
      reject,
      async () => resolve(await getDownloadURL(task.snapshot.ref)),
    );
  });
}

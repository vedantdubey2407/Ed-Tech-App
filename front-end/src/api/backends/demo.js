// In-browser implementation of the document-store interface, for demo mode
// and tests. Data lives in memory and is persisted to localStorage.
// It mirrors the Firestore semantics services.js relies on: paths, merges,
// collection-group queries, array sentinels and live listeners.
import { buildDemoSeed, DEMO_SEED_VERSION } from './demoSeed.js';
import { toMillis } from '../../lib/learning/time.js';

const STORE_KEY = 'eduverse-demo-store';
const SESSION_KEY = 'eduverse-demo-session';

const ARRAY_ADD = '__arrayAdd';
const ARRAY_REMOVE = '__arrayRemove';

function storageAvailable() {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function authError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

function compare(a, b) {
  const ma = toMillis(a);
  const mb = toMillis(b);
  if (ma !== null && mb !== null && typeof a !== 'string') return ma - mb;
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  return a < b ? -1 : 1;
}

function matches(docData, [field, op, value]) {
  const v = docData[field];
  switch (op) {
    case '==':
      return v === value;
    case '!=':
      return v !== value;
    case 'in':
      return value.includes(v);
    case 'array-contains':
      return Array.isArray(v) && v.includes(value);
    case '>=':
      return compare(v, value) >= 0;
    case '<=':
      return compare(v, value) <= 0;
    case '>':
      return compare(v, value) > 0;
    case '<':
      return compare(v, value) < 0;
    default:
      throw new Error(`Unsupported operator ${op}`);
  }
}

export function createDemoBackend({ persist = storageAvailable(), seed = buildDemoSeed, now = () => Date.now() } = {}) {
  let state = null; // { version, docs: {path: data}, users: [{uid,email,password,displayName}], nextId }
  let session = null;
  const authListeners = new Set();
  const listeners = new Set();

  function load() {
    if (persist) {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.version === DEMO_SEED_VERSION) state = parsed;
        }
        const s = localStorage.getItem(SESSION_KEY);
        session = s ? JSON.parse(s) : null;
      } catch {
        state = null;
      }
    }
    if (!state) state = { version: DEMO_SEED_VERSION, nextId: 1, ...seed(now()) };
  }
  load();

  function save() {
    if (!persist) return;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      /* quota exceeded or private mode: keep working in memory */
    }
  }

  const key = (path) => path.join('/');
  const newId = () => `d${(state.nextId++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const withMeta = (k, data) => ({ id: k.split('/').pop(), _path: k, ...structuredClone(data) });

  function resolveSentinels(prev = {}, data) {
    const out = { ...data };
    for (const [f, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && (ARRAY_ADD in v || ARRAY_REMOVE in v)) {
        const current = Array.isArray(prev[f]) ? prev[f] : [];
        if (ARRAY_ADD in v) out[f] = current.some((x) => JSON.stringify(x) === JSON.stringify(v[ARRAY_ADD])) ? current : [...current, v[ARRAY_ADD]];
        else out[f] = current.filter((x) => JSON.stringify(x) !== JSON.stringify(v[ARRAY_REMOVE]));
      }
    }
    return out;
  }

  function write(k, data, merge) {
    const prev = state.docs[k];
    const resolved = resolveSentinels(merge ? prev : {}, data);
    state.docs[k] = merge && prev ? { ...prev, ...resolved } : resolved;
  }

  function changed() {
    save();
    // Notify asynchronously, like Firestore snapshot listeners.
    queueMicrotask(() => listeners.forEach((l) => l()));
  }

  function runQuery(spec) {
    let rows = Object.entries(state.docs).filter(([k]) => {
      const parts = k.split('/');
      if (spec.group) return parts.length >= 2 && parts[parts.length - 2] === spec.group;
      return parts.length === spec.path.length + 1 && k.startsWith(`${key(spec.path)}/`);
    });
    for (const w of spec.where ?? []) rows = rows.filter(([, d]) => matches(d, w));
    if (spec.orderBy) {
      const [f, dir = 'asc'] = spec.orderBy;
      rows.sort(([, a], [, b]) => (dir === 'desc' ? -1 : 1) * compare(a[f], b[f]));
    }
    if (spec.limit) rows = rows.slice(0, spec.limit);
    return rows.map(([k, d]) => withMeta(k, d));
  }

  const notifyAuth = () => {
    const user = session ? state.users.find((u) => u.uid === session.uid) : null;
    const payload = user ? { uid: user.uid, email: user.email, displayName: user.displayName } : null;
    authListeners.forEach((cb) => cb(payload));
  };

  const delay = (v) => new Promise((r) => setTimeout(() => r(v), 0));

  return {
    kind: 'demo',
    serverTime: () => now(),
    arrayAdd: (v) => ({ [ARRAY_ADD]: v }),
    arrayRemove: (v) => ({ [ARRAY_REMOVE]: v }),

    // --- auth ---
    onAuthChange(cb) {
      authListeners.add(cb);
      queueMicrotask(notifyAuth);
      return () => authListeners.delete(cb);
    },
    async signUp({ email, password, displayName }) {
      const normalized = email.trim().toLowerCase();
      if (state.users.some((u) => u.email === normalized)) throw authError('auth/email-already-in-use', 'Email already in use');
      if (!password || password.length < 6) throw authError('auth/weak-password', 'Weak password');
      const user = { uid: `user_${newId()}`, email: normalized, password, displayName: displayName || '' };
      state.users.push(user);
      session = { uid: user.uid };
      save();
      queueMicrotask(notifyAuth);
      return { uid: user.uid, email: user.email };
    },
    async signIn({ email, password }) {
      const user = state.users.find((u) => u.email === email.trim().toLowerCase() && u.password === password);
      if (!user) throw authError('auth/invalid-credential', 'Invalid credentials');
      session = { uid: user.uid };
      save();
      queueMicrotask(notifyAuth);
      return { uid: user.uid, email: user.email };
    },
    async signOut() {
      session = null;
      save();
      queueMicrotask(notifyAuth);
    },
    async resetPassword() {
      throw authError('demo/unsupported', 'Password reset emails are not sent in demo mode.');
    },

    // --- documents ---
    async getDoc(path) {
      const k = key(path);
      return delay(state.docs[k] ? withMeta(k, state.docs[k]) : null);
    },
    async query(spec) {
      return delay(runQuery(spec));
    },
    async addDoc(collectionPath, data) {
      const id = newId();
      write(key([...collectionPath, id]), data, false);
      changed();
      return id;
    },
    async setDoc(path, data, { merge = false } = {}) {
      write(key(path), data, merge);
      changed();
    },
    async updateDoc(path, data) {
      const k = key(path);
      if (!state.docs[k]) throw new Error(`No document to update at ${k}`);
      // Like Firestore, dotted keys in updateDoc are nested field paths.
      const flat = {};
      for (const [f, v] of Object.entries(data)) {
        if (!f.includes('.')) {
          flat[f] = v;
          continue;
        }
        const [head, ...rest] = f.split('.');
        const target = structuredClone(flat[head] ?? state.docs[k][head] ?? {});
        let cursor = target;
        rest.slice(0, -1).forEach((seg) => (cursor = cursor[seg] ??= {}));
        cursor[rest[rest.length - 1]] = v;
        flat[head] = target;
      }
      write(k, flat, true);
      changed();
    },
    async deleteDoc(path) {
      delete state.docs[key(path)];
      changed();
    },
    async setMany(entries) {
      for (const { path, data } of entries) write(key(path), data, true);
      changed();
    },
    watchDoc(path, cb) {
      const k = key(path);
      const run = () => cb(state.docs[k] ? withMeta(k, state.docs[k]) : null);
      listeners.add(run);
      queueMicrotask(run);
      return () => listeners.delete(run);
    },
    watchQuery(spec, cb) {
      const run = () => cb(runQuery(spec));
      listeners.add(run);
      queueMicrotask(run);
      return () => listeners.delete(run);
    },

    // --- files ---
    async upload(_path, file, onProgress) {
      onProgress?.(1);
      // Object URLs last for this browser session only; demo-mode uploads are not persisted.
      const isBlob = typeof Blob !== 'undefined' && file instanceof Blob;
      return isBlob && URL.createObjectURL ? URL.createObjectURL(file) : `#demo-upload/${encodeURIComponent(file.name)}`;
    },

    // --- demo-only ---
    reset() {
      state = { version: DEMO_SEED_VERSION, nextId: 1, ...seed(now()) };
      session = null;
      save();
      notifyAuth();
      changed();
    },
    demoAccounts: () => state.users.filter((u) => u.demoLogin).map(({ email, password, demoLogin }) => ({ email, password, label: demoLogin })),
  };
}

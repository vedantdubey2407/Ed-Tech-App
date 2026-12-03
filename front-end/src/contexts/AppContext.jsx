import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getApi } from '../api/index.js';

const ApiContext = createContext(null);
const AuthContext = createContext(null);
const ToastContext = createContext(null);

/**
 * Loads the backend once, then tracks the signed-in user and their live
 * profile document (role, badges). `user` merges both.
 */
export function AppProvider({ children, apiOverride }) {
  const [api, setApi] = useState(apiOverride ?? null);
  const [bootError, setBootError] = useState(null);
  const [authUser, setAuthUser] = useState(undefined); // undefined = not known yet
  const [profile, setProfile] = useState(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  useEffect(() => {
    if (apiOverride) return undefined;
    let alive = true;
    getApi()
      .then((a) => alive && setApi(a))
      .catch((e) => alive && setBootError(e));
    return () => {
      alive = false;
    };
  }, [apiOverride]);

  useEffect(() => {
    if (!api) return undefined;
    return api.onAuthChange((u) => {
      setAuthUser(u);
      if (!u) {
        setProfile(null);
        setProfileLoaded(true);
      } else {
        setProfileLoaded(false);
      }
    });
  }, [api]);

  useEffect(() => {
    if (!api || !authUser) return undefined;
    return api.watchProfile(
      authUser.uid,
      (p) => {
        setProfile(p);
        setProfileLoaded(true);
      },
      () => setProfileLoaded(true),
    );
  }, [api, authUser]);

  const user = useMemo(() => {
    if (!authUser) return null;
    return {
      ...authUser,
      ...(profile ?? {}),
      uid: authUser.uid,
      email: authUser.email,
      displayName: profile?.displayName || authUser.displayName || authUser.email?.split('@')[0],
      role: profile?.role ?? 'student',
      badges: profile?.badges ?? [],
    };
  }, [authUser, profile]);

  const ready = Boolean(api) && authUser !== undefined && (authUser === null || profileLoaded);

  return (
    <ApiContext.Provider value={api}>
      <AuthContext.Provider value={{ user, ready, bootError }}>
        <ToastProvider>{children}</ToastProvider>
      </AuthContext.Provider>
    </ApiContext.Provider>
  );
}

export function useApi() {
  return useContext(ApiContext);
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AppProvider>');
  return ctx;
}

function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (message, { tone = 'neutral', duration = 4000 } = {}) => {
      const id = ++idRef.current;
      setToasts((t) => [...t.slice(-3), { id, message, tone }]);
      if (duration) setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );
  const tones = {
    neutral: 'bg-ink text-paper',
    good: 'bg-good text-white',
    bad: 'bg-bad text-white',
  };
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div aria-live="polite" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((t) => (
          <button
            key={t.id}
            onClick={() => dismiss(t.id)}
            className={`rounded-full px-4 py-2 text-sm font-medium shadow-lg ${tones[t.tone] ?? tones.neutral}`}
          >
            {t.message}
          </button>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, Presentation } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { IS_DEMO } from '../../api/index.js';
import { Alert, Button, Card, Input } from '../../components/ui/index.jsx';
import { friendlyError } from '../../lib/utils.js';
import { useDocumentTitle } from '../../hooks/useAsync.js';

export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="mx-auto max-w-md py-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-2 text-ink-soft">{subtitle}</p>}
      <Card className="mt-6 p-6">{children}</Card>
    </div>
  );
}

export default function Login() {
  useDocumentTitle('Log in');
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const target = location.state?.from || '/';

  useEffect(() => {
    if (user) navigate(target, { replace: true });
  }, [user, navigate, target]);

  async function submit(e, creds = { email, password }) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.signIn(creds);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  }

  async function reset() {
    if (!email) {
      setError('Enter your email above first, then choose "Forgot password".');
      return;
    }
    try {
      await api.resetPassword(email);
      toast('Password reset email sent', { tone: 'good' });
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  const demoAccounts = IS_DEMO ? api?.backend.demoAccounts() ?? [] : [];

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to pick up where you left off.">
      {demoAccounts.length > 0 && (
        <div className="mb-6 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted">One-click demo accounts</div>
          <div className="grid grid-cols-2 gap-2">
            {demoAccounts.map((a) => (
              <Button key={a.email} variant="secondary" onClick={() => submit(null, a)} disabled={busy}>
                {a.label === 'Instructor' ? <Presentation className="h-4 w-4" aria-hidden /> : <GraduationCap className="h-4 w-4" aria-hidden />}
                {a.label}
              </Button>
            ))}
          </div>
          <div className="pt-2 text-center text-xs text-muted">or log in with email</div>
        </div>
      )}
      {error && (
        <Alert tone="bad" className="mb-4">
          {error}
        </Alert>
      )}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Button type="submit" className="w-full" loading={busy} disabled={!email || !password}>
          Log in
        </Button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <button onClick={reset} className="text-muted hover:text-ink">
          Forgot password?
        </button>
        <Link to="/signup" className="font-medium text-brand hover:underline">
          Create an account
        </Link>
      </div>
    </AuthLayout>
  );
}

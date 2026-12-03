import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GraduationCap, Presentation } from 'lucide-react';
import { useApi, useAuth } from '../../contexts/AppContext.jsx';
import { Alert, Button, Input } from '../../components/ui/index.jsx';
import { cn, friendlyError } from '../../lib/utils.js';
import { useDocumentTitle } from '../../hooks/useAsync.js';
import { AuthLayout } from './Login.jsx';

export default function SignUp() {
  useDocumentTitle('Create account');
  const api = useApi();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ displayName: '', email: '', password: '', role: params.get('role') === 'instructor' ? 'instructor' : 'student' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function validate() {
    const e = {};
    if (!form.displayName.trim()) e.displayName = 'Tell us what to call you.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email address.';
    if (form.password.length < 6) e.password = 'Use at least 6 characters.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(e) {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    setError('');
    try {
      await api.signUp(form);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  }

  const roles = [
    { value: 'student', label: 'I want to learn', icon: GraduationCap },
    { value: 'instructor', label: 'I want to teach', icon: Presentation },
  ];

  return (
    <AuthLayout title="Create your account" subtitle="Free, and your progress is saved from the first quiz.">
      {error && (
        <Alert tone="bad" className="mb-4">
          {error}
        </Alert>
      )}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Account type</legend>
          <div className="grid grid-cols-2 gap-2">
            {roles.map(({ value, label, icon: Icon }) => (
              <label
                key={value}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors',
                  form.role === value ? 'border-brand bg-brand-soft text-brand' : 'border-line-strong hover:bg-sunken',
                )}
              >
                <input type="radio" name="role" value={value} checked={form.role === value} onChange={set('role')} className="sr-only" />
                <Icon className="h-4 w-4" aria-hidden /> {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Input label="Name" autoComplete="name" value={form.displayName} onChange={set('displayName')} error={errors.displayName} />
        <Input label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
          hint="At least 6 characters."
        />
        <Button type="submit" className="w-full" loading={busy}>
          Create account
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}

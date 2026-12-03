import { forwardRef, useId } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Loader2, Star } from 'lucide-react';
import { cn } from '../../lib/utils.js';

// ---------------------------------------------------------------- buttons
const BUTTON_VARIANTS = {
  primary: 'bg-brand text-paper hover:bg-brand-hover shadow-sm',
  secondary: 'bg-surface text-ink border border-line-strong hover:border-ink-soft hover:bg-sunken/50',
  ghost: 'text-ink-soft hover:bg-sunken hover:text-ink',
  amber: 'bg-amber text-ink hover:brightness-95 shadow-sm',
  danger: 'bg-surface text-bad border border-bad/30 hover:bg-bad-soft',
};
const BUTTON_SIZES = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
};

export const Button = forwardRef(function Button(
  { as, to, variant = 'primary', size = 'md', loading = false, className, children, disabled, ...props },
  ref,
) {
  const cls = cn(
    'inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium transition-[background,border,color,filter] disabled:cursor-not-allowed disabled:opacity-55',
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className,
  );
  if (to) {
    return (
      <Link ref={ref} to={to} className={cls} {...props}>
        {children}
      </Link>
    );
  }
  const Comp = as ?? 'button';
  return (
    <Comp ref={ref} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </Comp>
  );
});

// ---------------------------------------------------------------- surfaces
export function Card({ className, children, as = 'section', ...props }) {
  const Tag = as;
  return (
    <Tag className={cn('rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]', className)} {...props}>
      {children}
    </Tag>
  );
}

export function CardHeader({ title, subtitle, action, icon: Icon, className }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 border-b border-line px-5 py-4', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon && <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />}
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold leading-tight">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions, children }) {
  return (
    <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-amber-ink">{eyebrow}</div>}
        <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-ink-soft">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

// ---------------------------------------------------------------- status
const PILL_TONES = {
  neutral: 'bg-sunken text-ink-soft',
  brand: 'bg-brand-soft text-brand',
  amber: 'bg-amber-soft text-amber-ink',
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  info: 'bg-info-soft text-info',
};
export function Pill({ tone = 'neutral', className, children, ...props }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', PILL_TONES[tone], className)} {...props}>
      {children}
    </span>
  );
}

export function Spinner({ className, label = 'Loading' }) {
  return (
    <span role="status" className={cn('inline-flex items-center gap-2 text-muted', className)}>
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Skeleton({ className }) {
  return <div className={cn('skeleton h-4', className)} aria-hidden />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action, className }) {
  return (
    <div className={cn('flex flex-col items-center rounded-xl border border-dashed border-line-strong px-6 py-10 text-center', className)}>
      {Icon && (
        <div className="mb-3 rounded-full bg-sunken p-3">
          <Icon className="h-6 w-6 text-muted" aria-hidden />
        </div>
      )}
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {children && <p className="mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Could not load this page' }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-xl border border-bad/25 bg-bad-soft/50 px-6 py-10 text-center">
      <AlertTriangle className="mb-2 h-6 w-6 text-bad" aria-hidden />
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-soft">
        {error?.code === 'permission-denied' ? 'You do not have access to this data.' : error?.message || 'Check your connection and try again.'}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Alert({ tone = 'info', children, className }) {
  const tones = {
    info: 'border-info/25 bg-info-soft/60 text-ink',
    warn: 'border-warn/30 bg-warn-soft text-ink',
    bad: 'border-bad/25 bg-bad-soft text-ink',
    good: 'border-good/25 bg-good-soft text-ink',
  };
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={cn('rounded-lg border px-4 py-3 text-sm', tones[tone], className)}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- forms
export function Field({ label, hint, error, children, className, htmlFor }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      {children}
      {error ? <p className="text-sm text-bad">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

const inputCls =
  'block w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-sunken';

export const Input = forwardRef(function Input({ label, hint, error, className, id, ...props }, ref) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId} className={className}>
      <input ref={ref} id={inputId} aria-invalid={Boolean(error) || undefined} className={inputCls} {...props} />
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea({ label, hint, error, className, id, rows = 4, ...props }, ref) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId} className={className}>
      <textarea ref={ref} id={inputId} rows={rows} aria-invalid={Boolean(error) || undefined} className={inputCls} {...props} />
    </Field>
  );
});

export const Select = forwardRef(function Select({ label, hint, error, className, id, children, ...props }, ref) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId} className={className}>
      <select ref={ref} id={inputId} className={inputCls} {...props}>
        {children}
      </select>
    </Field>
  );
});

// ---------------------------------------------------------------- tabs
export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div role="tablist" className={cn('scrollbar-none flex gap-1 overflow-x-auto border-b border-line', className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            '-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
            value === t.value ? 'border-brand text-ink' : 'border-transparent text-muted hover:text-ink',
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-sunken px-1.5 text-xs tabular text-muted">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- data display
export function Stat({ label, value, sub, tone, icon: Icon }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted">
        <span>{label}</span>
        {Icon && <Icon className="h-4 w-4" aria-hidden />}
      </div>
      <div className={cn('mt-2 font-display text-3xl font-semibold tabular', tone === 'bad' && 'text-bad', tone === 'good' && 'text-good')}>
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function ProgressBar({ value, className, tone = 'brand', label }) {
  const v = Math.max(0, Math.min(1, value || 0));
  const tones = { brand: 'bg-brand', amber: 'bg-amber', good: 'bg-good', bad: 'bg-bad' };
  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-sunken', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      aria-label={label}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-500', tones[tone])} style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 56, stroke = 5, label }) {
  const v = Math.max(0, Math.min(1, value || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(v * 100)}% complete`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-sunken)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute text-xs font-semibold tabular">{Math.round(v * 100)}%</span>
    </div>
  );
}

export function StarRating({ value = 0, onChange, size = 'h-4 w-4', label = 'Rating' }) {
  const interactive = typeof onChange === 'function';
  return (
    <div className="inline-flex items-center gap-0.5" role={interactive ? 'radiogroup' : 'img'} aria-label={interactive ? label : `${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = value >= n - 0.25;
        const icon = <Star className={cn(size, filled ? 'fill-amber text-amber' : 'text-line-strong')} aria-hidden />;
        return interactive ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className="p-0.5">
            {icon}
          </button>
        ) : (
          <span key={n}>{icon}</span>
        );
      })}
    </div>
  );
}

export function Avatar({ name, className }) {
  const letters = (name || '?')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');
  return (
    <span className={cn('inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand', className)} aria-hidden>
      {letters || '?'}
    </span>
  );
}

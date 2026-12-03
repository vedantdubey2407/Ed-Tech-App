import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarClock, Layers, PlayCircle, Repeat2, Target } from 'lucide-react';
import { cn, pct } from '../../lib/utils.js';
import { formatDate, toMillis } from '../../lib/learning/time.js';
import { Pill, ProgressBar } from '../ui/index.jsx';

const LEVEL_TONE = { insufficient: 'neutral', struggling: 'bad', developing: 'warn', proficient: 'info', mastered: 'good' };

/**
 * A point estimate with its uncertainty band on a 0–100% track.
 * The shaded span is the 90% Wilson interval; the tick is the estimate.
 */
export function ConfidenceBar({ p, low, high, className }) {
  const valid = Number.isFinite(p);
  return (
    <div className={cn('relative h-2.5 w-full rounded-full bg-sunken', className)} role="img" aria-label={valid ? `Estimate ${pct(p)}, 90% interval ${pct(low)} to ${pct(high)}` : 'No estimate'}>
      {[0.5, 0.7, 0.85].map((t) => (
        <span key={t} className="absolute top-0 h-full w-px bg-line-strong/70" style={{ left: `${t * 100}%` }} aria-hidden />
      ))}
      {valid && (
        <>
          <span className="absolute top-0 h-full rounded-full bg-brand/25" style={{ left: `${low * 100}%`, width: `${Math.max(1, (high - low) * 100)}%` }} />
          <span className="absolute -top-1 h-[18px] w-1 -translate-x-1/2 rounded-full bg-brand" style={{ left: `${p * 100}%` }} />
        </>
      )}
    </div>
  );
}

export function MasteryLevelPill({ level }) {
  return <Pill tone={LEVEL_TONE[level.key]}>{level.label}</Pill>;
}

export function MasteryList({ mastery, limit, compact = false }) {
  const rows = limit ? mastery.slice(0, limit) : mastery;
  return (
    <ul className="divide-y divide-line">
      {rows.map((m) => (
        <li key={m.topic} className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2', compact ? 'py-2.5' : 'py-3')}>
          <div className="min-w-0">
            <div className="truncate font-medium">{m.topic}</div>
            <div className="text-xs text-muted tabular">
              {m.level.key === 'insufficient' ? (
                <>
                  {m.answered} answer{m.answered === 1 ? '' : 's'} so far: not enough recent evidence to estimate
                </>
              ) : (
                <>
                  {pct(m.p)} correct · 90% range {pct(m.low)}–{pct(m.high)} · {m.answered} answers
                </>
              )}
            </div>
          </div>
          <MasteryLevelPill level={m.level} />
          <ConfidenceBar p={m.level.key === 'insufficient' ? NaN : m.p} low={m.low} high={m.high} className="col-span-2" />
        </li>
      ))}
    </ul>
  );
}

/** Score history as a small line chart; points are attempts, oldest → newest. */
export function ScoreChart({ attempts, height = 140 }) {
  const pts = [...attempts]
    .filter((a) => Number.isFinite(a.percentage))
    .sort((a, b) => (toMillis(a.completedAt) ?? 0) - (toMillis(b.completedAt) ?? 0));
  if (pts.length < 2) {
    return <p className="py-6 text-center text-sm text-muted">Complete at least two quizzes to see your score trend.</p>;
  }
  const w = 600;
  const padX = 28;
  const padY = 14;
  const x = (i) => padX + (i * (w - padX * 2)) / (pts.length - 1);
  const y = (v) => padY + ((100 - v) / 100) * (height - padY * 2);
  const path = pts.map((a, i) => `${i ? 'L' : 'M'}${x(i)},${y(a.percentage)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="h-auto w-full" role="img" aria-label={`Quiz scores over ${pts.length} attempts`}>
      {[0, 50, 100].map((g) => (
        <g key={g}>
          <line x1={padX} x2={w - padX} y1={y(g)} y2={y(g)} stroke="var(--color-line)" strokeDasharray={g === 50 ? '3 4' : undefined} />
          <text x={4} y={y(g) + 4} fontSize="10" fill="var(--color-muted)" className="tabular">
            {g}
          </text>
        </g>
      ))}
      <path d={`${path} L${x(pts.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="var(--color-brand)" opacity="0.07" />
      <path d={path} fill="none" stroke="var(--color-brand)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((a, i) => (
        <circle key={a.id ?? i} cx={x(i)} cy={y(a.percentage)} r="3.5" fill="var(--color-surface)" stroke="var(--color-brand)" strokeWidth="2">
          <title>{`${a.quizTitle}: ${a.percentage}% (${formatDate(a.completedAt)})`}</title>
        </circle>
      ))}
    </svg>
  );
}

/** Horizontal bars, e.g. answer-option distribution. */
export function BarList({ rows, valueLabel = (r) => pct(r.share) }) {
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
          <div className="relative overflow-hidden rounded-md bg-sunken">
            <div className={cn('absolute inset-y-0 left-0 rounded-md', r.highlight ? 'bg-good/25' : r.warn ? 'bg-amber/35' : 'bg-line-strong/60')} style={{ width: `${(r.share || 0) * 100}%` }} />
            <div className="relative truncate px-2 py-1">
              {r.label}
              {r.tag && <span className="ml-2 text-xs font-medium text-good">{r.tag}</span>}
            </div>
          </div>
          <span className="text-right tabular text-muted">{valueLabel(r)}</span>
        </li>
      ))}
    </ul>
  );
}

const REC_ICON = { assignment: CalendarClock, review: Repeat2, practice: Target, lecture: PlayCircle };

export function RecommendationList({ recs }) {
  return (
    <ol className="space-y-2">
      {recs.map((r, i) => {
        const Icon = REC_ICON[r.kind] ?? ArrowRight;
        return (
          <li key={`${r.kind}-${i}`}>
            <Link to={r.to} className="group flex items-start gap-3 rounded-xl border border-line bg-surface p-4 transition-shadow hover:shadow-[var(--shadow-lift)]">
              <span className={cn('mt-0.5 rounded-lg p-2', i === 0 ? 'bg-amber text-ink' : 'bg-sunken text-ink-soft')}>
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{r.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{r.why}</span>
              </span>
              <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

const CATEGORY_TINT = {
  Mathematics: 'from-[#1f4e46] to-[#2c6b5f]',
  Science: 'from-[#2f5d7c] to-[#3d7aa0]',
  History: 'from-[#7a4a2a] to-[#a0643a]',
  'Computer Science': 'from-[#3b3567] to-[#544c8f]',
};

export function CourseCard({ course, progress, stats }) {
  const tint = CATEGORY_TINT[course.category] ?? 'from-[#3b3f47] to-[#555a63]';
  return (
    <Link
      to={`/courses/${course.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)] transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]"
    >
      <div className={cn('relative h-28 bg-gradient-to-br p-4 text-paper', tint)}>
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] opacity-80">{course.category || 'Course'}</div>
        <BookOpen className="absolute bottom-3 right-4 h-10 w-10 opacity-20 transition-transform group-hover:rotate-6" aria-hidden />
        {course.level && <span className="absolute bottom-3 left-4 rounded-full bg-paper/15 px-2 py-0.5 text-xs backdrop-blur">{course.level}</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-lg font-semibold leading-snug">{course.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{course.description}</p>
        <div className="mt-auto pt-4">
          {progress !== undefined ? (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-muted">
                <span>Progress</span>
                <span className="tabular">{pct(progress)}</span>
              </div>
              <ProgressBar value={progress} label={`${course.title} progress`} />
            </div>
          ) : (
            <div className="flex items-center gap-3 text-xs text-muted">
              {stats?.lectures !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5" aria-hidden /> {stats.lectures} lectures
                </span>
              )}
              {course.instructorName && <span className="truncate">by {course.instructorName}</span>}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

const RISK_TONE = { high: 'bad', medium: 'warn', low: 'good' };
export function RiskPill({ level }) {
  const label = { high: 'High risk', medium: 'Watch', low: 'On track' }[level];
  return <Pill tone={RISK_TONE[level]}>{label}</Pill>;
}

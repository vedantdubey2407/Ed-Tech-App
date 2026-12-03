import { Award, BarChart3, FileCheck2, Info, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { loadLearnerOverview } from '../../lib/learnerData.js';
import { MasteryList, ScoreChart } from '../../components/learning/index.jsx';
import { Card, CardHeader, EmptyState, ErrorState, PageHeader, PageSkeleton, Pill, ProgressBar } from '../../components/ui/index.jsx';
import { BADGES } from '../../lib/learning/badges.js';
import { formatDate, formatDuration } from '../../lib/learning/time.js';
import { pct } from '../../lib/utils.js';

export default function ProgressPage() {
  useDocumentTitle('Progress');
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync((api) => loadLearnerOverview(api, user), [user.uid]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;

  const { mastery, attempts, submissions, courses, cards } = data;
  const held = new Map((user.badges ?? []).map((b) => [b.id ?? b.name, b]));

  return (
    <div>
      <PageHeader eyebrow="Your learning record" title="Progress" description="Everything here is computed from your own quiz answers, reviews and submissions." />

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader icon={Target} title="Topic mastery" subtitle="Weakest first" />
            <div className="px-5 py-2">
              {mastery.length ? (
                <MasteryList mastery={mastery} />
              ) : (
                <EmptyState title="No quiz answers yet" className="my-4">
                  Topic estimates appear after your first quiz.
                </EmptyState>
              )}
            </div>
            <details className="border-t border-line px-5 py-3 text-sm text-muted">
              <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-ink-soft">
                <Info className="h-4 w-4" aria-hidden /> How is this calculated?
              </summary>
              <p className="mt-2">
                Each answer counts as evidence about a topic. Answers lose half their weight every 30 days, so recent work matters most. The bar shows the estimated
                share you would get right; the shaded band is a 90% Wilson confidence interval. Levels are based on the <em>low end</em> of the band: a topic is
                “Mastered” only when even the cautious estimate is at least 85%. With fewer than 3 effective answers, no level is given.
              </p>
            </details>
          </Card>

          <Card>
            <CardHeader icon={BarChart3} title="Quiz scores over time" subtitle={`${attempts.length} attempt${attempts.length === 1 ? '' : 's'}`} />
            <div className="p-5">
              <ScoreChart attempts={attempts} />
            </div>
            {attempts.length > 0 && (
              <div className="overflow-x-auto border-t border-line">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-5 py-2 font-medium">Quiz</th>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Time</th>
                      <th className="px-5 py-2 text-right font-medium">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {attempts.slice(0, 12).map((a) => (
                      <tr key={a.id}>
                        <td className="px-5 py-2.5">
                          <Link to={`/quizzes/${a.quizId}`} className="font-medium hover:underline">
                            {a.quizTitle}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 text-muted">{formatDate(a.completedAt, { day: 'numeric', month: 'short' })}</td>
                        <td className="px-3 py-2.5 text-muted tabular">{a.durationSec ? formatDuration(a.durationSec) : '—'}</td>
                        <td className="px-5 py-2.5 text-right font-mono tabular">
                          {a.score}/{a.totalQuestions} <span className="text-muted">({a.percentage}%)</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Courses" />
            <ul className="divide-y divide-line">
              {courses.length ? (
                courses.map((c) => (
                  <li key={c.id} className="px-5 py-3">
                    <div className="mb-1.5 flex justify-between text-sm">
                      <Link to={`/courses/${c.id}`} className="font-medium hover:underline">
                        {c.title}
                      </Link>
                      <span className="tabular text-muted">{pct(c.progress)}</span>
                    </div>
                    <ProgressBar value={c.progress} label={`${c.title} progress`} />
                  </li>
                ))
              ) : (
                <li className="px-5 py-6 text-center text-sm text-muted">Not enrolled in any courses.</li>
              )}
            </ul>
          </Card>

          <Card>
            <CardHeader icon={Award} title="Badges" subtitle={`${held.size} of ${Object.keys(BADGES).length} earned`} />
            <ul className="grid grid-cols-2 gap-3 p-5">
              {Object.entries(BADGES).map(([id, b]) => {
                const got = held.get(id) ?? held.get(b.name);
                return (
                  <li key={id} className={`rounded-xl border p-3 ${got ? 'border-amber/50 bg-amber-soft' : 'border-dashed border-line-strong opacity-60'}`}>
                    <Award className={`h-5 w-5 ${got ? 'text-amber-ink' : 'text-muted'}`} aria-hidden />
                    <div className="mt-1 text-sm font-semibold">{b.name}</div>
                    <div className="text-xs text-muted">{got?.context ? `${b.description} (${got.context})` : b.description}</div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Review deck" subtitle="Spaced-repetition cards from missed questions" />
            <dl className="grid grid-cols-3 gap-2 p-5 text-center">
              <div>
                <dt className="text-xs text-muted">Total</dt>
                <dd className="font-display text-2xl font-semibold tabular">{cards.length}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Due now</dt>
                <dd className="font-display text-2xl font-semibold tabular">{data.dueCards.length}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Retained</dt>
                <dd className="font-display text-2xl font-semibold tabular">{data.retainedCards}</dd>
              </div>
            </dl>
            <p className="border-t border-line px-5 py-3 text-xs text-muted">A card counts as retained after three successful reviews in a row.</p>
          </Card>

          <Card>
            <CardHeader icon={FileCheck2} title="Submissions" />
            <ul className="divide-y divide-line">
              {submissions.length ? (
                submissions.slice(0, 8).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <Link to={`/assignments/${s.assignmentId}`} className="min-w-0 truncate font-medium hover:underline">
                      {s.assignmentTitle || s.fileName}
                    </Link>
                    {s.score !== null && s.score !== undefined ? (
                      <Pill tone="good">
                        {s.score}/{s.maxPoints}
                      </Pill>
                    ) : s.grade ? (
                      <Pill tone="good">{s.grade}</Pill>
                    ) : (
                      <Pill>Pending</Pill>
                    )}
                  </li>
                ))
              ) : (
                <li className="px-5 py-6 text-center text-sm text-muted">No submissions yet.</li>
              )}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

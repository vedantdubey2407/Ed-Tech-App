import { AlertTriangle, BookPlus, ClipboardCheck, FlaskConical, MessageCircleQuestion, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { loadCourseAnalytics } from '../../lib/courseAnalytics.js';
import { RiskPill } from '../../components/learning/index.jsx';
import { Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, PageSkeleton, Pill, ProgressBar, Stat } from '../../components/ui/index.jsx';
import { relativeTime } from '../../lib/learning/time.js';
import { pct } from '../../lib/utils.js';

export default function TeachOverview() {
  useDocumentTitle('Teaching');
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(
    async (api) => {
      const [courses, posts] = await Promise.all([api.listCoursesByInstructor(user.uid), api.listPostsForInstructor(user.uid)]);
      const analytics = await Promise.all(courses.map((c) => loadCourseAnalytics(api, c.id)));
      return { analytics: analytics.filter((a) => a.course), posts };
    },
    [user.uid],
  );

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;

  const { analytics, posts } = data;

  if (!analytics.length) {
    return (
      <div>
        <PageHeader eyebrow="Teaching" title={`Welcome, ${user.displayName}`} />
        <EmptyState icon={BookPlus} title="Create your first course" action={<Button to="/teach/courses/new">New course</Button>}>
          Add lectures, build quizzes with explanations and set assignments. Analytics appear here as soon as learners start.
        </EmptyState>
      </div>
    );
  }

  const allLearners = analytics.flatMap((a) => a.learners.map((l) => ({ ...l, course: a.course })));
  const uniqueLearners = new Set(allLearners.map((l) => l.uid)).size;
  const atRisk = allLearners.filter((l) => l.level === 'high');
  const ungraded = analytics.flatMap((a) => a.assignmentStats.filter((s) => s.ungraded > 0).map((s) => ({ ...s, course: a.course })));
  const flaggedQuizzes = analytics.flatMap((a) => a.quizReports.filter((r) => r.flagged.length && r.report.reliable).map((r) => ({ ...r, course: a.course })));

  const roots = posts.filter((p) => !p.parentId);
  const answered = new Set(posts.filter((p) => p.parentId && p.isInstructor).map((p) => p.parentId));
  const openQuestions = roots.filter((p) => !answered.has(p.id) && p.userId !== user.uid);

  return (
    <div>
      <PageHeader
        eyebrow="Teaching"
        title={`Good to see you, ${user.displayName}`}
        description="What needs your attention across your courses, computed from learners' real activity."
        actions={<Button to="/teach/courses/new">New course</Button>}
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Learners" value={uniqueLearners} sub={`across ${analytics.length} course${analytics.length > 1 ? 's' : ''}`} icon={Users} />
        <Stat label="High-risk flags" value={atRisk.length} sub="learner–course pairs" tone={atRisk.length ? 'bad' : undefined} icon={AlertTriangle} />
        <Stat label="To grade" value={ungraded.reduce((s, x) => s + x.ungraded, 0)} sub="latest submissions without a score" icon={ClipboardCheck} />
        <Stat label="Open questions" value={openQuestions.length} sub="discussion posts with no instructor reply" icon={MessageCircleQuestion} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Your courses" />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-5 py-2 font-medium">Course</th>
                    <th className="px-3 py-2 font-medium">Learners</th>
                    <th className="px-3 py-2 font-medium">Avg. completion</th>
                    <th className="px-5 py-2 font-medium">Flags</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {analytics.map((a) => (
                    <tr key={a.course.id} className="hover:bg-sunken/40">
                      <td className="px-5 py-3">
                        <Link to={`/teach/courses/${a.course.id}`} className="font-medium hover:underline">
                          {a.course.title}
                        </Link>
                        <div className="text-xs text-muted">
                          {a.lectures.length} lectures · {a.quizzes.length} quizzes · {a.assignments.length} assignments
                        </div>
                      </td>
                      <td className="px-3 py-3 tabular">{a.learners.length}</td>
                      <td className="w-40 px-3 py-3">
                        {a.avgCompletion === null ? (
                          <span className="text-muted">—</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <ProgressBar value={a.avgCompletion} label="Average completion" />
                            <span className="w-9 text-right text-xs tabular text-muted">{pct(a.avgCompletion)}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {a.learners.filter((l) => l.level === 'high').length > 0 && <Pill tone="bad">{a.learners.filter((l) => l.level === 'high').length} at risk</Pill>}
                          {a.quizReports.some((r) => r.flagged.length && r.report.reliable) && <Pill tone="warn">quiz items</Pill>}
                          {a.assignmentStats.some((s) => s.ungraded) && <Pill tone="info">grading</Pill>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <CardHeader icon={AlertTriangle} title="Learners who may need a nudge" subtitle="Rule-based early warnings: the reasons are shown, not predicted" />
            <ul className="divide-y divide-line">
              {atRisk.length === 0 ? (
                <li className="px-5 py-6 text-center text-sm text-muted">No high-risk flags right now.</li>
              ) : (
                atRisk.slice(0, 6).map((l) => (
                  <li key={`${l.uid}-${l.course.id}`} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{l.name}</div>
                        <div className="text-xs text-muted">{l.course.title}</div>
                      </div>
                      <RiskPill level={l.level} />
                    </div>
                    <ul className="mt-1.5 list-inside list-disc text-xs text-ink-soft">
                      {l.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </li>
                ))
              )}
            </ul>
            {atRisk.length > 6 && <p className="border-t border-line px-5 py-2 text-xs text-muted">Showing 6 of {atRisk.length}. Open a course to see all learners.</p>}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader icon={FlaskConical} title="Quiz questions to check" subtitle="From item analysis of first attempts" />
            <ul className="divide-y divide-line">
              {flaggedQuizzes.length === 0 ? (
                <li className="px-5 py-6 text-center text-sm text-muted">No problem questions detected (or not enough attempts yet).</li>
              ) : (
                flaggedQuizzes.map((r) => (
                  <li key={r.quiz.id}>
                    <Link to={`/teach/quizzes/${r.quiz.id}/analysis`} className="block px-5 py-3 hover:bg-sunken/40">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{r.quiz.title}</span>
                        <Pill tone={r.flagged.some((i) => i.flags.some((f) => f.severity === 'error')) ? 'bad' : 'warn'}>
                          {r.flagged.length} item{r.flagged.length > 1 ? 's' : ''}
                        </Pill>
                      </div>
                      <div className="mt-1 line-clamp-2 text-xs text-muted">{r.flagged[0].flags.find((f) => f.severity !== 'info')?.text}</div>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </Card>

          <Card>
            <CardHeader icon={ClipboardCheck} title="Grading queue" />
            <ul className="divide-y divide-line">
              {ungraded.length === 0 ? (
                <li className="px-5 py-6 text-center text-sm text-muted">Nothing waiting to be graded.</li>
              ) : (
                ungraded.map((s) => (
                  <li key={s.assignment.id}>
                    <Link to={`/teach/assignments/${s.assignment.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-sunken/40">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{s.assignment.title}</div>
                        <div className="text-xs text-muted">{s.course.title}</div>
                      </div>
                      <Pill tone="info">{s.ungraded} to grade</Pill>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </Card>

          <Card>
            <CardHeader icon={MessageCircleQuestion} title="Unanswered questions" />
            <ul className="divide-y divide-line">
              {openQuestions.length === 0 ? (
                <li className="px-5 py-6 text-center text-sm text-muted">Every question has an instructor reply.</li>
              ) : (
                openQuestions.slice(0, 5).map((p) => (
                  <li key={p.id}>
                    <Link to={`/courses/${p.courseId}`} className="block px-5 py-3 hover:bg-sunken/40">
                      <p className="line-clamp-2 text-sm">{p.text}</p>
                      <div className="mt-1 text-xs text-muted">
                        {p.userName || p.userEmail} · {relativeTime(p.createdAt)}
                      </div>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

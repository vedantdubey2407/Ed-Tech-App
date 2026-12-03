import { BookOpen, CalendarClock, Flame, Repeat2, Sparkles, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { loadLearnerOverview } from '../../lib/learnerData.js';
import { CourseCard, MasteryList, RecommendationList } from '../../components/learning/index.jsx';
import { Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, PageSkeleton, Stat } from '../../components/ui/index.jsx';
import { formatDate, relativeTime } from '../../lib/learning/time.js';

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function StudentDashboard() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync((api) => loadLearnerOverview(api, user), [user.uid]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;

  const firstName = user.displayName?.split(' ')[0];
  const { courses, dueCards, mastery, recs, trend, streak, upcoming, attempts, cards, retainedCards } = data;

  if (!courses.length) {
    return (
      <div>
        <PageHeader eyebrow={greeting()} title={`Welcome, ${firstName}`} description="Enrol in a course to start building your learning record." />
        <EmptyState icon={BookOpen} title="You are not enrolled in any courses yet" action={<Button to="/courses">Browse courses</Button>}>
          Once you start, this page shows what to study next, the questions due for review and how well you know each topic.
        </EmptyState>
      </div>
    );
  }

  const assessed = mastery.filter((m) => m.level.key !== 'insufficient');
  return (
    <div>
      <PageHeader
        eyebrow={greeting()}
        title={`Welcome back, ${firstName}`}
        description={
          dueCards.length
            ? `${dueCards.length} question${dueCards.length > 1 ? 's are' : ' is'} due for review. A few minutes now keeps them from slipping.`
            : 'You are all caught up on reviews. Here is what to work on next.'
        }
        actions={
          dueCards.length > 0 && (
            <Button to="/review" variant="amber" size="lg">
              <Repeat2 className="h-4 w-4" aria-hidden /> Start review ({dueCards.length})
            </Button>
          )
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Due for review" value={dueCards.length} sub={`${cards.length} cards · ${retainedCards} retained`} icon={Repeat2} />
        <Stat label="Learning streak" value={`${streak} day${streak === 1 ? '' : 's'}`} sub="Days in a row with activity" icon={Flame} />
        <Stat
          label="Score trend"
          value={trend ? `${trend.slope > 0 ? '+' : ''}${trend.slope.toFixed(1)}` : '—'}
          sub={trend ? `points per attempt across ${trend.attempts} quizzes` : 'Needs 3+ quiz attempts'}
          tone={trend ? (trend.slope >= 0 ? 'good' : 'bad') : undefined}
          icon={trend && trend.slope < 0 ? TrendingDown : TrendingUp}
        />
        <Stat label="Topics assessed" value={assessed.length} sub={`of ${mastery.length} topics with enough answers`} icon={Target} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader icon={Sparkles} title="Recommended next steps" subtitle="Ranked by urgency. Each one says why it was suggested." />
            <div className="p-4">
              {recs.length ? (
                <RecommendationList recs={recs} />
              ) : (
                <p className="py-4 text-center text-sm text-muted">Nothing urgent. Explore a new course or retake a quiz to strengthen a topic.</p>
              )}
            </div>
          </Card>

          <section>
            <div className="mb-3 flex items-end justify-between">
              <h2 className="font-display text-xl font-semibold">Your courses</h2>
              <Link to="/courses" className="text-sm font-medium text-brand hover:underline">
                Browse all
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {courses.map((c) => (
                <CourseCard key={c.id} course={c} progress={c.progress} />
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader
              icon={Target}
              title="Weakest topics"
              subtitle="Estimated accuracy with a 90% range"
              action={
                <Link to="/progress" className="text-sm font-medium text-brand hover:underline">
                  All topics
                </Link>
              }
            />
            <div className="px-5 py-2">
              {mastery.length ? (
                <MasteryList mastery={mastery} limit={4} compact />
              ) : (
                <p className="py-6 text-center text-sm text-muted">Take a quiz to see topic estimates.</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader icon={CalendarClock} title="Upcoming deadlines" />
            <ul className="divide-y divide-line">
              {upcoming.length ? (
                upcoming.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <Link to={`/assignments/${a.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-sunken/50">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{a.title}</div>
                        <div className="text-xs text-muted">{a.courseTitle}</div>
                      </div>
                      <div className="shrink-0 text-right text-xs">
                        <div className="font-medium">{relativeTime(a.dueDate)}</div>
                        <div className="text-muted">{formatDate(a.dueDate, { day: 'numeric', month: 'short' })}</div>
                      </div>
                    </Link>
                  </li>
                ))
              ) : (
                <li className="px-5 py-6 text-center text-sm text-muted">No open assignments.</li>
              )}
            </ul>
          </Card>

          {attempts.length > 0 && (
            <Card>
              <CardHeader title="Recent quizzes" />
              <ul className="divide-y divide-line">
                {attempts.slice(0, 4).map((a) => (
                  <li key={a.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <Link to={`/quizzes/${a.quizId}`} className="block truncate font-medium hover:underline">
                        {a.quizTitle}
                      </Link>
                      <div className="text-xs text-muted">{relativeTime(a.completedAt)}</div>
                    </div>
                    <span className="font-mono text-sm tabular">{a.percentage}%</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Save } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { Avatar, Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, PageSkeleton, Pill, Stat, Tabs } from '../../components/ui/index.jsx';
import { formatDate, relativeTime, toMillis } from '../../lib/learning/time.js';
import { mean } from '../../lib/learning/stats.js';
import { cn, formatBytes, friendlyError, pct } from '../../lib/utils.js';
import NotFound from '../NotFound.jsx';

export default function Grading() {
  const { assignmentId } = useParams();
  const { user } = useAuth();
  const [filter, setFilter] = useState('ungraded');
  const { data, loading, error, reload, setData } = useAsync(
    async (api) => {
      const assignment = await api.getAssignment(assignmentId);
      if (!assignment) return { assignment: null };
      const [course, submissions, enrollments] = await Promise.all([
        api.getCourse(assignment.courseId),
        api.listSubmissionsForAssignment(assignmentId),
        api.listEnrollmentsForCourse(assignment.courseId),
      ]);
      return { assignment, course, submissions, enrollments };
    },
    [assignmentId],
  );
  useDocumentTitle(data?.assignment ? `Grade · ${data.assignment.title}` : 'Grading');

  const derived = useMemo(() => {
    if (!data?.assignment) return null;
    const latest = new Map();
    const counts = new Map();
    for (const s of data.submissions) {
      counts.set(s.userId, (counts.get(s.userId) ?? 0) + 1);
      const prev = latest.get(s.userId);
      if (!prev || (toMillis(s.submittedAt) ?? 0) > (toMillis(prev.submittedAt) ?? 0)) latest.set(s.userId, s);
    }
    const rows = [...latest.values()].map((s) => ({ ...s, versions: counts.get(s.userId) }));
    const graded = rows.filter((s) => s.score !== null && s.score !== undefined);
    const max = data.assignment.maxPoints || 1;
    const bins = [0, 0, 0, 0, 0]; // <50, 50-65, 65-80, 80-90, 90+
    graded.forEach((s) => {
      const f = s.score / (s.maxPoints || max);
      bins[f < 0.5 ? 0 : f < 0.65 ? 1 : f < 0.8 ? 2 : f < 0.9 ? 3 : 4] += 1;
    });
    const submitted = new Set(rows.map((r) => r.userId));
    const missing = data.enrollments.filter((e) => !submitted.has(e.userId));
    return { rows, graded, bins, missing, meanFrac: graded.length ? mean(graded.map((s) => s.score / (s.maxPoints || max))) : null };
  }, [data]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  if (!data.assignment) return <NotFound title="Assignment not found" />;
  if (data.assignment.instructorId && data.assignment.instructorId !== user.uid) return <NotFound title="This is not your assignment" />;

  const { assignment, course } = data;
  const { rows, graded, bins, missing, meanFrac } = derived;
  const due = toMillis(assignment.dueDate);
  const shown = filter === 'ungraded' ? rows.filter((r) => r.score === null || r.score === undefined) : rows;
  const binLabels = ['< 50%', '50–64%', '65–79%', '80–89%', '90%+'];
  const maxBin = Math.max(1, ...bins);

  function onGraded(updated) {
    setData((d) => ({ ...d, submissions: d.submissions.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)) }));
  }

  return (
    <div>
      <Link to={`/teach/courses/${assignment.courseId}?tab=assignments`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {course?.title}
      </Link>
      <PageHeader
        eyebrow="Grading"
        title={assignment.title}
        description={`${assignment.maxPoints ?? '—'} points · ${due ? `due ${formatDate(due, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : 'no due date'}`}
      />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Submitted" value={`${rows.length}/${data.enrollments.length}`} sub="enrolled learners" />
        <Stat label="Graded" value={graded.length} sub={`${rows.length - graded.length} remaining`} />
        <Stat label="Mean score" value={meanFrac === null ? '—' : pct(meanFrac)} />
        <Stat label="Late" value={rows.filter((r) => r.late).length} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div>
          <Tabs
            className="mb-4"
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'ungraded', label: 'To grade', count: rows.length - graded.length },
              { value: 'all', label: 'All', count: rows.length },
            ]}
          />
          {shown.length === 0 ? (
            <EmptyState title={rows.length ? 'Everything is graded' : 'No submissions yet'}>
              {rows.length ? 'Switch to "All" to review or change grades.' : 'Submissions appear here as soon as learners upload them.'}
            </EmptyState>
          ) : (
            <div className="space-y-3">
              {shown.map((s) => (
                <SubmissionRow key={s.id} s={s} maxPoints={s.maxPoints ?? assignment.maxPoints} onGraded={onGraded} />
              ))}
            </div>
          )}
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Score distribution" subtitle={`${graded.length} graded`} />
            <div className="space-y-2 p-5">
              {bins.map((b, i) => (
                <div key={binLabels[i]} className="grid grid-cols-[4.5rem_1fr_1.5rem] items-center gap-2 text-xs">
                  <span className="text-muted">{binLabels[i]}</span>
                  <span className="h-3 overflow-hidden rounded bg-sunken">
                    <span className={cn('block h-full rounded', i === 0 ? 'bg-bad/60' : 'bg-brand/60')} style={{ width: `${(b / maxBin) * 100}%` }} />
                  </span>
                  <span className="text-right tabular">{b}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader title="Not submitted" subtitle={due && due < Date.now() ? 'Deadline has passed' : 'Deadline not reached yet'} />
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {missing.length === 0 ? (
                <li className="px-5 py-4 text-sm text-muted">
                  {data.enrollments.length ? 'Every enrolled learner has submitted.' : 'No learners are enrolled in this course yet.'}
                </li>
              ) : (
                missing.map((e) => (
                  <li key={e.userId} className="flex items-center gap-2 px-5 py-2.5 text-sm">
                    <Avatar name={e.userName || e.userEmail} className="h-6 w-6 text-[10px]" />
                    <span className="truncate">{e.userName || e.userEmail}</span>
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

function SubmissionRow({ s, maxPoints, onGraded }) {
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const [score, setScore] = useState(s.score ?? '');
  const [feedback, setFeedback] = useState(s.feedback ?? '');
  const [busy, setBusy] = useState(false);
  const dirty = String(score) !== String(s.score ?? '') || feedback !== (s.feedback ?? '');
  const isGraded = s.score !== null && s.score !== undefined;

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.gradeSubmission({ studentId: s.userId, submissionId: s.id, score, maxPoints, feedback }, user);
      onGraded({ id: s.id, score: Number(score), feedback: feedback.trim() });
      toast(`Saved grade for ${s.studentName || s.studentEmail}`, { tone: 'good' });
    } catch (err) {
      toast(friendlyError(err), { tone: 'bad' });
    }
    setBusy(false);
  }

  const realFile = s.fileURL && !s.fileURL.startsWith('#');
  return (
    <Card className="p-4">
      <form onSubmit={save} className="grid gap-4 md:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Avatar name={s.studentName || s.studentEmail} />
            <span className="font-medium">{s.studentName || s.studentEmail}</span>
            {s.late && <Pill tone="warn">Late</Pill>}
            {isGraded && <Pill tone="good">Graded</Pill>}
            {s.versions > 1 && <Pill>{s.versions} versions</Pill>}
          </div>
          <div className="mt-2 flex items-center gap-2 text-sm">
            {realFile ? (
              <a href={s.fileURL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
                <Download className="h-4 w-4" aria-hidden /> {s.fileName}
              </a>
            ) : (
              <span className="text-muted" title="Sample data: no real file is attached">
                {s.fileName} (sample)
              </span>
            )}
            <span className="text-xs text-muted">
              {formatBytes(s.fileSize)} · {relativeTime(s.submittedAt)}
            </span>
          </div>
          <textarea
            aria-label={`Feedback for ${s.studentName || s.studentEmail}`}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={2}
            placeholder="Feedback for the learner (optional)"
            className="mt-3 block w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <div className="flex items-start gap-2 md:flex-col md:items-end">
          <label className="flex items-center gap-1.5 text-sm">
            <input
              type="number"
              min={0}
              max={maxPoints}
              step="0.5"
              required
              aria-label={`Score for ${s.studentName || s.studentEmail}`}
              value={score}
              onChange={(e) => setScore(e.target.value)}
              className="w-20 rounded-lg border border-line-strong px-2 py-2 text-right font-mono focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
            <span className="text-muted">/ {maxPoints}</span>
          </label>
          <Button type="submit" size="sm" loading={busy} disabled={!dirty || score === ''}>
            <Save className="h-4 w-4" aria-hidden /> Save
          </Button>
        </div>
      </form>
    </Card>
  );
}

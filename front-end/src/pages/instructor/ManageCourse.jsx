import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, Eye, FileText, FlaskConical, Pencil, PlayCircle, Plus, Trash2, Users } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { loadCourseAnalytics } from '../../lib/courseAnalytics.js';
import { RiskPill } from '../../components/learning/index.jsx';
import { Alert, Button, Card, EmptyState, ErrorState, Input, PageHeader, PageSkeleton, Pill, ProgressBar, Stat, Tabs, Textarea } from '../../components/ui/index.jsx';
import { formatDate, relativeTime, toMillis } from '../../lib/learning/time.js';
import { cn, friendlyError, pct } from '../../lib/utils.js';
import NotFound from '../NotFound.jsx';

export default function ManageCourse() {
  const { courseId } = useParams();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'learners';
  const { data, loading, error, reload } = useAsync((api) => loadCourseAnalytics(api, courseId), [courseId]);
  useDocumentTitle(data?.course ? `Manage · ${data.course.title}` : 'Manage course');

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  if (!data.course) return <NotFound title="Course not found" />;
  if (data.course.instructorId !== user.uid) return <NotFound title="This is not your course" message="Only the instructor who created a course can manage it." />;

  const { course, learners, lectures, quizzes, assignments, quizReports, assignmentStats } = data;
  const high = learners.filter((l) => l.level === 'high').length;
  const withAvg = learners.filter((l) => l.quizAverage !== null);

  return (
    <div>
      <PageHeader
        eyebrow="Manage course"
        title={course.title}
        description={course.description}
        actions={
          <Button to={`/courses/${courseId}`} variant="secondary">
            <Eye className="h-4 w-4" aria-hidden /> View as learner
          </Button>
        }
      />
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Enrolled" value={learners.length} icon={Users} />
        <Stat label="Avg. completion" value={data.avgCompletion === null ? '—' : pct(data.avgCompletion)} />
        <Stat
          label="Avg. first-attempt quiz score"
          value={withAvg.length ? `${Math.round(withAvg.reduce((s, l) => s + l.quizAverage, 0) / withAvg.length)}%` : '—'}
          sub={`${withAvg.length} learners with quiz attempts`}
        />
        <Stat label="High-risk flags" value={high} tone={high ? 'bad' : undefined} />
      </div>

      <Tabs
        className="mb-6"
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
        tabs={[
          { value: 'learners', label: 'Learners', count: learners.length },
          { value: 'quizzes', label: 'Quizzes', count: quizzes.length },
          { value: 'lectures', label: 'Lectures', count: lectures.length },
          { value: 'assignments', label: 'Assignments', count: assignments.length },
        ]}
      />

      {tab === 'learners' && <LearnersTab learners={learners} />}
      {tab === 'quizzes' && <QuizzesTab courseId={courseId} quizReports={quizReports} onChange={reload} />}
      {tab === 'lectures' && <LecturesTab course={course} lectures={lectures} onChange={reload} />}
      {tab === 'assignments' && <AssignmentsTab courseId={courseId} stats={assignmentStats} enrolled={learners.length} onChange={reload} />}
    </div>
  );
}

function LearnersTab({ learners }) {
  const [open, setOpen] = useState(null);
  if (!learners.length) {
    return (
      <EmptyState icon={Users} title="No learners yet">
        Learners appear here once they enrol or start a lecture.
      </EmptyState>
    );
  }
  return (
    <Card>
      <div className="border-b border-line px-5 py-3 text-sm text-muted">
        Status uses transparent rules (inactivity, low first-attempt scores, falling trend, missed deadlines, low completion), not a trained model. Open a row for
        the reasons.
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-5 py-2 font-medium">Learner</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Completion</th>
              <th className="px-3 py-2 font-medium">Quiz avg.</th>
              <th className="px-3 py-2 font-medium">Last active</th>
              <th className="px-5 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {learners.map((l) => (
              <FragmentRow key={l.uid} l={l} open={open === l.uid} onToggle={() => setOpen(open === l.uid ? null : l.uid)} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function FragmentRow({ l, open, onToggle }) {
  return (
    <>
      <tr className="hover:bg-sunken/40">
        <td className="px-5 py-3">
          <div className="font-medium">{l.name}</div>
          <div className="text-xs text-muted">{l.email}</div>
        </td>
        <td className="px-3 py-3">
          <RiskPill level={l.level} />
        </td>
        <td className="w-36 px-3 py-3">
          <div className="flex items-center gap-2">
            <ProgressBar value={l.completion ?? 0} label={`${l.name} completion`} />
            <span className="w-9 text-right text-xs tabular text-muted">{pct(l.completion)}</span>
          </div>
        </td>
        <td className={cn('px-3 py-3 font-mono tabular', l.quizAverage !== null && l.quizAverage < 50 && 'text-bad')}>
          {l.quizAverage === null ? '—' : `${Math.round(l.quizAverage)}%`}
        </td>
        <td className="px-3 py-3 text-muted">{l.lastActivity ? relativeTime(l.lastActivity) : '—'}</td>
        <td className="px-5 py-3 text-right">
          {l.reasons.length > 0 && (
            <button onClick={onToggle} aria-expanded={open} className="inline-flex items-center gap-1 text-xs font-medium text-brand">
              Why <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} aria-hidden />
            </button>
          )}
        </td>
      </tr>
      {open && (
        <tr className="bg-sunken/40">
          <td colSpan={6} className="px-5 py-3">
            <ul className="list-inside list-disc space-y-0.5 text-sm text-ink-soft">
              {l.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
}

function QuizzesTab({ courseId, quizReports, onChange }) {
  const api = useApi();
  const toast = useToast();
  async function remove(quiz) {
    if (!window.confirm(`Delete "${quiz.title}"? Learners' past results are kept, but the quiz can no longer be taken.`)) return;
    try {
      await api.deleteQuiz(quiz.id);
      toast('Quiz deleted');
      onChange();
    } catch (err) {
      toast(friendlyError(err), { tone: 'bad' });
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button to={`/teach/quizzes/new?course=${courseId}`}>
          <Plus className="h-4 w-4" aria-hidden /> New quiz
        </Button>
      </div>
      {quizReports.length === 0 ? (
        <EmptyState icon={FlaskConical} title="No quizzes yet">
          Quizzes feed the learners' review decks and mastery estimates, and give you item analysis.
        </EmptyState>
      ) : (
        quizReports.map(({ quiz, report, flagged }) => (
          <Card key={quiz.id} className="p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold">{quiz.title}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>{quiz.questions.length} questions</span>·<span>{report.respondents} learners attempted</span>
                  {report.meanScore !== null && (
                    <>
                      ·<span>mean first attempt {pct(report.meanScore)}</span>
                    </>
                  )}
                  {report.kr20 !== null && (
                    <>
                      ·<span>KR-20 {report.kr20.toFixed(2)}</span>
                    </>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {!report.reliable && <Pill>Needs 5+ learners for analysis</Pill>}
                  {report.reliable && flagged.length === 0 && <Pill tone="good">No item problems detected</Pill>}
                  {report.reliable && flagged.length > 0 && <Pill tone="warn">{flagged.length} item(s) to check</Pill>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button to={`/teach/quizzes/${quiz.id}/analysis`} variant="secondary" size="sm">
                  <FlaskConical className="h-4 w-4" aria-hidden /> Item analysis
                </Button>
                <Button to={`/teach/quizzes/${quiz.id}/edit`} variant="secondary" size="sm">
                  <Pencil className="h-4 w-4" aria-hidden /> Edit
                </Button>
                <Button variant="danger" size="sm" onClick={() => remove(quiz)} aria-label={`Delete ${quiz.title}`}>
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </div>
          </Card>
        ))
      )}
    </div>
  );
}

function LecturesTab({ course, lectures, onChange }) {
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ title: '', description: '', videoURL: '' });
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setProgress(0);
    try {
      await api.addLecture({ courseId: course.id, ...form, file }, user, setProgress);
      toast('Lecture added', { tone: 'good' });
      setForm({ title: '', description: '', videoURL: '' });
      setFile(null);
      e.target.reset();
      onChange();
    } catch (err) {
      setError(friendlyError(err));
    }
    setProgress(null);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
      <Card>
        {lectures.length === 0 ? (
          <EmptyState icon={PlayCircle} title="No lectures yet" className="m-5">
            Upload a video or link one hosted elsewhere.
          </EmptyState>
        ) : (
          <ol className="divide-y divide-line">
            {lectures.map((l, i) => (
              <li key={l.id} className="flex items-center gap-3 px-5 py-3">
                <span className="font-mono text-xs text-muted">{String(i + 1).padStart(2, '0')}</span>
                <PlayCircle className="h-5 w-5 text-brand" aria-hidden />
                <Link to={`/courses/${course.id}/lectures/${l.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                  {l.title}
                </Link>
                <span className="text-xs text-muted">{formatDate(l.createdAt, { day: 'numeric', month: 'short' })}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
      <Card className="h-fit p-5">
        <h3 className="font-display text-lg font-semibold">Add a lecture</h3>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <Input label="Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required maxLength={160} />
          <Textarea label="Summary (optional)" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          <Input label="Video file" type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} hint="MP4 or WebM, up to 200 MB. For longer videos, paste a direct link instead." />
          {!file && (
            <Input
              label="…or a video link"
              type="url"
              placeholder="https://…/lecture.mp4"
              value={form.videoURL}
              onChange={(e) => setForm((f) => ({ ...f, videoURL: e.target.value }))}
              hint="A direct link to a video file that the browser can play."
            />
          )}
          {progress !== null && <ProgressBar value={progress} label="Upload progress" />}
          {error && <Alert tone="bad">{error}</Alert>}
          <Button type="submit" className="w-full" loading={progress !== null} disabled={!form.title.trim() || (!file && !form.videoURL.trim())}>
            Add lecture
          </Button>
        </form>
      </Card>
    </div>
  );
}

function AssignmentsTab({ courseId, stats, enrolled, onChange }) {
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const defaultDue = () => {
    const d = new Date(Date.now() + 7 * 86400000);
    d.setHours(23, 59, 0, 0);
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d - off).toISOString().slice(0, 16);
  };
  const [form, setForm] = useState({ title: '', description: '', dueDate: defaultDue(), maxPoints: 100 });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.createAssignment({ courseId, ...form, dueDate: new Date(form.dueDate).getTime(), maxPoints: Number(form.maxPoints) }, user);
      toast('Assignment published', { tone: 'good' });
      setForm({ title: '', description: '', dueDate: defaultDue(), maxPoints: 100 });
      onChange();
    } catch (err) {
      setError(friendlyError(err));
    }
    setBusy(false);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
      <Card>
        {stats.length === 0 ? (
          <EmptyState icon={FileText} title="No assignments yet" className="m-5" />
        ) : (
          <ul className="divide-y divide-line">
            {stats.map(({ assignment: a, submitted, ungraded, late, meanScore }) => {
              const due = toMillis(a.dueDate);
              return (
                <li key={a.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="font-medium">{a.title}</div>
                    <div className="mt-0.5 text-xs text-muted">
                      {due ? `Due ${formatDate(due, { day: 'numeric', month: 'short' })} (${relativeTime(due)})` : 'No due date'} · {a.maxPoints ?? '—'} pts
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Pill>
                        {submitted}/{enrolled} submitted
                      </Pill>
                      {ungraded > 0 && <Pill tone="info">{ungraded} to grade</Pill>}
                      {late > 0 && <Pill tone="warn">{late} late</Pill>}
                      {meanScore !== null && <Pill tone="good">mean {pct(meanScore)}</Pill>}
                    </div>
                  </div>
                  <Button to={`/teach/assignments/${a.id}`} variant="secondary" size="sm">
                    Grade
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card className="h-fit p-5">
        <h3 className="font-display text-lg font-semibold">New assignment</h3>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <Input label="Title" value={form.title} onChange={set('title')} required maxLength={160} />
          <Textarea label="Instructions" value={form.description} onChange={set('description')} required rows={4} />
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <Input label="Due" type="datetime-local" value={form.dueDate} onChange={set('dueDate')} required />
            <Input label="Points" type="number" min={1} max={1000} value={form.maxPoints} onChange={set('maxPoints')} required />
          </div>
          {error && <Alert tone="bad">{error}</Alert>}
          <Button type="submit" className="w-full" loading={busy}>
            Publish assignment
          </Button>
        </form>
      </Card>
    </div>
  );
}

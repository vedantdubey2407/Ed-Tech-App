import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, FileCheck2, MessageSquareQuote, UploadCloud } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { Alert, Button, Card, CardHeader, ErrorState, PageSkeleton, Pill, ProgressBar } from '../../components/ui/index.jsx';
import { formatDate, relativeTime, toMillis } from '../../lib/learning/time.js';
import { cn, formatBytes, friendlyError } from '../../lib/utils.js';
import { LIMITS } from '../../api/config.js';
import NotFound from '../NotFound.jsx';

export default function AssignmentPage() {
  const { assignmentId } = useParams();
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [err, setErr] = useState('');
  const [dragging, setDragging] = useState(false);

  const { data, loading, error, reload } = useAsync(
    async (a) => {
      const assignment = await a.getAssignment(assignmentId);
      if (!assignment) return { assignment: null };
      const [course, mine] = await Promise.all([
        a.getCourse(assignment.courseId),
        a.listSubmissionsForUser(user.uid).then((s) => s.filter((x) => x.assignmentId === assignmentId)),
      ]);
      return { assignment, course, mine };
    },
    [assignmentId, user.uid],
  );
  useDocumentTitle(data?.assignment?.title);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  if (!data.assignment) return <NotFound title="Assignment not found" />;

  const { assignment, course, mine } = data;
  const due = toMillis(assignment.dueDate);
  const overdue = due !== null && due < Date.now();
  const isInstructor = user.role === 'instructor';

  function pick(f) {
    setErr('');
    if (!f) return;
    if (f.size > LIMITS.submissionBytes) {
      setErr('Files must be 25 MB or smaller.');
      return;
    }
    setFile(f);
  }

  async function submit() {
    setErr('');
    setProgress(0);
    try {
      await api.submitAssignment(assignment, file, user, setProgress);
      toast('Submission received', { tone: 'good' });
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      reload();
    } catch (e) {
      setErr(friendlyError(e));
    }
    setProgress(null);
  }

  return (
    <div className="mx-auto max-w-3xl">
      {course && (
        <Link to={`/courses/${assignment.courseId}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {course.title}
        </Link>
      )}
      <Card className="p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="brand">Assignment</Pill>
          {assignment.maxPoints && <Pill>{assignment.maxPoints} points</Pill>}
          {due !== null && (
            <Pill tone={overdue ? 'bad' : due - Date.now() < 3 * 86400000 ? 'warn' : 'neutral'}>
              <CalendarClock className="h-3.5 w-3.5" aria-hidden /> {overdue ? 'Was due' : 'Due'} {relativeTime(due)}
            </Pill>
          )}
        </div>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">{assignment.title}</h1>
        {due !== null && <p className="mt-1 text-sm text-muted">Due {formatDate(due, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</p>}
        <div className="mt-6 whitespace-pre-wrap leading-relaxed text-ink-soft">{assignment.description}</div>
        {isInstructor && assignment.instructorId === user.uid && (
          <Button to={`/teach/assignments/${assignment.id}`} className="mt-6">
            Open grading
          </Button>
        )}
      </Card>

      {!isInstructor && (
        <>
          {mine.length > 0 && (
            <Card className="mt-6">
              <CardHeader icon={FileCheck2} title="Your submissions" subtitle="The most recent one is graded." />
              <ul className="divide-y divide-line">
                {mine.map((s, i) => (
                  <li key={s.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <a href={s.fileURL} target="_blank" rel="noopener noreferrer" className="block truncate font-medium text-brand hover:underline">
                          {s.fileName}
                        </a>
                        <div className="text-xs text-muted">
                          {formatDate(s.submittedAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {formatBytes(s.fileSize)}
                          {i === 0 && mine.length > 1 && ' · latest'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {s.late && <Pill tone="warn">Late</Pill>}
                        {s.score !== null && s.score !== undefined ? (
                          <Pill tone="good" className="text-sm">
                            {s.score} / {s.maxPoints ?? assignment.maxPoints}
                          </Pill>
                        ) : s.grade ? (
                          <Pill tone="good">Grade: {s.grade}</Pill>
                        ) : (
                          <Pill>Awaiting grade</Pill>
                        )}
                      </div>
                    </div>
                    {s.feedback && (
                      <div className="mt-3 flex gap-2 rounded-lg bg-sunken px-3 py-2 text-sm text-ink-soft">
                        <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
                        <span>{s.feedback}</span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="mt-6 p-6">
            <h2 className="font-display text-xl font-semibold">{mine.length ? 'Submit a new version' : 'Submit your work'}</h2>
            {overdue && (
              <Alert tone="warn" className="mt-3">
                The due date has passed. You can still submit, but it will be marked late.
              </Alert>
            )}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pick(e.dataTransfer.files?.[0]);
              }}
              className={cn(
                'mt-4 flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors',
                dragging ? 'border-brand bg-brand-soft/50' : 'border-line-strong',
              )}
            >
              <UploadCloud className="h-8 w-8 text-muted" aria-hidden />
              <p className="mt-2 text-sm">
                <label className="cursor-pointer font-medium text-brand hover:underline">
                  Choose a file
                  <input ref={inputRef} type="file" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
                </label>{' '}
                or drag it here
              </p>
              <p className="mt-1 text-xs text-muted">{file ? `${file.name} · ${formatBytes(file.size)}` : 'PDF, DOCX, images or notebooks, up to 25 MB'}</p>
            </div>
            {progress !== null && <ProgressBar value={progress} className="mt-4" label="Upload progress" />}
            {err && (
              <Alert tone="bad" className="mt-4">
                {err}
              </Alert>
            )}
            <Button className="mt-4 w-full" size="lg" onClick={submit} disabled={!file} loading={progress !== null}>
              Submit
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}

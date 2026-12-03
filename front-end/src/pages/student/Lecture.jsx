import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, PlayCircle } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle, useLive } from '../../hooks/useAsync.js';
import { Alert, Button, Card, ErrorState, PageSkeleton, ProgressBar } from '../../components/ui/index.jsx';
import { cn, friendlyError } from '../../lib/utils.js';
import { formatDuration } from '../../lib/learning/time.js';
import NotFound from '../NotFound.jsx';

const SAVE_EVERY_MS = 10_000;

export default function LecturePage() {
  const { courseId, lectureId } = useParams();
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const lastSave = useRef(0);
  const resumed = useRef(false);
  const [videoError, setVideoError] = useState(false);

  const { data, loading, error, reload } = useAsync(
    async (a) => {
      const [course, lectures] = await Promise.all([a.getCourse(courseId), a.listLectures(courseId)]);
      return { course, lectures };
    },
    [courseId],
  );
  const enrollment = useLive((a, set) => (user ? a.watchEnrollment(user.uid, courseId, set) : set(null)), [courseId, user?.uid]);
  const lecture = data?.lectures.find((l) => l.id === lectureId);
  useDocumentTitle(lecture?.title);
  const tracking = user?.role === 'student';

  useEffect(() => {
    resumed.current = false;
    setVideoError(false);
  }, [lectureId]);

  const save = useCallback(
    async (force = false) => {
      const v = videoRef.current;
      if (!tracking || !v || !Number.isFinite(v.duration) || v.currentTime < 1) return;
      const now = Date.now();
      if (!force && now - lastSave.current < SAVE_EVERY_MS) return;
      lastSave.current = now;
      try {
        if (!enrollment?.enrolledAt) await api.enroll(user, { ...data.course, id: courseId });
        await api.saveLectureProgress(user, courseId, lectureId, { position: v.currentTime, duration: v.duration });
      } catch (err) {
        console.error('Could not save lecture progress', err);
      }
    },
    [api, user, tracking, courseId, lectureId, enrollment?.enrolledAt, data?.course],
  );

  // Save when leaving the page.
  useEffect(() => () => void save(true), [save]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  if (!data.course || !lecture) return <NotFound title="Lecture not found" />;

  const idx = data.lectures.findIndex((l) => l.id === lectureId);
  const next = data.lectures[idx + 1];
  const prev = data.lectures[idx - 1];
  const completed = new Set(enrollment?.completedContent ?? []);
  const saved = enrollment?.lectureProgress?.[lectureId];

  function onLoaded() {
    const v = videoRef.current;
    if (!v || resumed.current) return;
    resumed.current = true;
    // Resume where the learner stopped, unless they had essentially finished.
    if (saved?.position > 5 && saved.duration && saved.position < saved.duration * 0.95) {
      v.currentTime = saved.position;
      toast(`Resumed at ${formatDuration(saved.position)}`);
    }
  }

  async function markDone() {
    try {
      await api.setItemComplete(user, courseId, lectureId, !completed.has(lectureId));
    } catch (err) {
      toast(friendlyError(err), { tone: 'bad' });
    }
  }

  return (
    <div>
      <Link to={`/courses/${courseId}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {data.course.title}
      </Link>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div>
          <div className="overflow-hidden rounded-[var(--radius-card)] bg-ink shadow-[var(--shadow-lift)]">
            {videoError ? (
              <div className="flex aspect-video items-center justify-center p-6 text-center text-sm text-paper/80">
                This video could not be loaded. It may have been removed, or the link may not allow playback here.
              </div>
            ) : (
              <video
                key={lecture.id}
                ref={videoRef}
                src={lecture.videoURL}
                controls
                playsInline
                preload="metadata"
                className="aspect-video w-full"
                onLoadedMetadata={onLoaded}
                onTimeUpdate={() => save(false)}
                onPause={() => save(true)}
                onEnded={async () => {
                  await save(true);
                  if (next) toast(`Up next: ${next.title}`);
                }}
                onError={() => setVideoError(true)}
              >
                Your browser does not support embedded video.
              </video>
            )}
          </div>
          <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-ink">
                Lecture {idx + 1} of {data.lectures.length}
              </div>
              <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">{lecture.title}</h1>
              {lecture.description && <p className="mt-2 max-w-2xl text-ink-soft">{lecture.description}</p>}
            </div>
            <div className="flex shrink-0 gap-2">
              {tracking && (
                <Button variant={completed.has(lectureId) ? 'secondary' : 'primary'} onClick={markDone}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                  {completed.has(lectureId) ? 'Completed' : 'Mark complete'}
                </Button>
              )}
            </div>
          </div>
          {tracking && <p className="mt-3 text-xs text-muted">Your position is saved as you watch. Lectures count as complete once 90% has been watched.</p>}
          {!user && (
            <Alert className="mt-4">
              <Link to="/signup" className="font-medium underline">
                Create an account
              </Link>{' '}
              to save your place and track progress.
            </Alert>
          )}
          <div className="mt-6 flex justify-between gap-3">
            {prev ? (
              <Button variant="secondary" onClick={() => navigate(`/courses/${courseId}/lectures/${prev.id}`)}>
                <ArrowLeft className="h-4 w-4" aria-hidden /> Previous
              </Button>
            ) : (
              <span />
            )}
            {next && (
              <Button onClick={() => navigate(`/courses/${courseId}/lectures/${next.id}`)}>
                Next lecture <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            )}
          </div>
        </div>

        <Card className="h-fit">
          <h2 className="border-b border-line px-4 py-3 font-display text-lg font-semibold">In this course</h2>
          <ol className="p-2">
            {data.lectures.map((l, i) => {
              const lp = enrollment?.lectureProgress?.[l.id];
              const frac = lp?.duration ? Math.min(1, lp.position / lp.duration) : 0;
              const done = completed.has(l.id);
              return (
                <li key={l.id}>
                  <Link
                    to={`/courses/${courseId}/lectures/${l.id}`}
                    aria-current={l.id === lectureId ? 'page' : undefined}
                    className={cn('flex gap-3 rounded-lg px-3 py-2.5 text-sm', l.id === lectureId ? 'bg-brand-soft' : 'hover:bg-sunken')}
                  >
                    {done ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-label="Completed" />
                    ) : (
                      <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block">
                        {i + 1}. {l.title}
                      </span>
                      {tracking && frac > 0 && !done && <ProgressBar value={frac} className="mt-1.5 h-1" label={`${l.title} watched`} />}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>
    </div>
  );
}

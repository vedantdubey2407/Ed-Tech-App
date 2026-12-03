import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, CheckCircle2, Circle, ClipboardList, FileText, MessageSquare, PlayCircle, Settings, Star } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle, useLive } from '../../hooks/useAsync.js';
import {
  Alert,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageSkeleton,
  Pill,
  ProgressRing,
  StarRating,
  Tabs,
  Textarea,
} from '../../components/ui/index.jsx';
import { cn, friendlyError } from '../../lib/utils.js';
import { formatDate, relativeTime, toMillis } from '../../lib/learning/time.js';
import NotFound from '../NotFound.jsx';

export default function CoursePage() {
  const { courseId } = useParams();
  const { user } = useAuth();
  const api = useApi();
  const toast = useToast();
  const [tab, setTab] = useState('content');
  const [enrolling, setEnrolling] = useState(false);

  const { data, loading, error, reload } = useAsync(
    async (a) => {
      const [course, lectures, quizzes, assignments, reviews, attempts, submissions] = await Promise.all([
        a.getCourse(courseId),
        a.listLectures(courseId),
        a.listQuizzes(courseId),
        a.listAssignments(courseId),
        a.listReviews(courseId),
        user ? a.listAttemptsForUser(user.uid) : [],
        user ? a.listSubmissionsForUser(user.uid) : [],
      ]);
      return { course, lectures, quizzes, assignments, reviews, attempts, submissions };
    },
    [courseId, user?.uid],
  );
  const enrollment = useLive((a, set) => (user ? a.watchEnrollment(user.uid, courseId, set) : set(null)), [courseId, user?.uid]);
  useDocumentTitle(data?.course?.title);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  if (!data.course) return <NotFound title="Course not found" />;

  const { course, lectures, quizzes, assignments, reviews } = data;
  const isOwner = user && course.instructorId === user.uid;
  const enrolled = Boolean(enrollment?.enrolledAt || enrollment?.completedContent?.length);
  const completed = new Set(enrollment?.completedContent ?? []);
  const allIds = [...lectures, ...quizzes, ...assignments].map((x) => x.id);
  const progress = allIds.length ? allIds.filter((id) => completed.has(id)).length / allIds.length : 0;
  const avgRating = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  async function enroll() {
    setEnrolling(true);
    try {
      await api.enroll(user, { ...course, id: courseId });
      toast(`Enrolled in ${course.title}`, { tone: 'good' });
    } catch (err) {
      toast(friendlyError(err), { tone: 'bad' });
    }
    setEnrolling(false);
  }

  async function toggle(id) {
    try {
      await api.setItemComplete(user, courseId, id, !completed.has(id));
    } catch (err) {
      toast(friendlyError(err), { tone: 'bad' });
    }
  }

  const canTrack = user && user.role === 'student' && enrolled;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link to="/courses" className="hover:text-ink">
          Courses
        </Link>{' '}
        / <span className="text-ink">{course.title}</span>
      </nav>

      <header className="mb-8 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <div className="mb-3 flex flex-wrap gap-2">
            {course.category && <Pill tone="brand">{course.category}</Pill>}
            {course.level && <Pill>{course.level}</Pill>}
          </div>
          <h1 className="font-display text-4xl font-semibold tracking-tight">{course.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-ink-soft">{course.description}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
            {course.instructorName && <span>Taught by {course.instructorName}</span>}
            <span className="inline-flex items-center gap-1.5">
              <StarRating value={avgRating} />
              <span className="tabular">{reviews.length ? `${avgRating.toFixed(1)} (${reviews.length})` : 'No reviews yet'}</span>
            </span>
            <span>
              {lectures.length} lectures · {quizzes.length} quizzes · {assignments.length} assignments
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {isOwner && (
            <Button to={`/teach/courses/${courseId}`} variant="secondary">
              <Settings className="h-4 w-4" aria-hidden /> Manage course
            </Button>
          )}
          {canTrack && <ProgressRing value={progress} size={64} label={`Course ${Math.round(progress * 100)}% complete`} />}
          {user?.role === 'student' && !enrolled && (
            <Button size="lg" onClick={enroll} loading={enrolling}>
              Enrol for free
            </Button>
          )}
          {!user && (
            <Button to="/signup" size="lg">
              Sign up to enrol
            </Button>
          )}
        </div>
      </header>

      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'content', label: 'Course content', count: allIds.length },
          { value: 'discussion', label: 'Discussion' },
          { value: 'reviews', label: 'Reviews', count: reviews.length },
        ]}
      />

      {tab === 'content' && (
        <div className="space-y-6">
          {user?.role === 'student' && !enrolled && (
            <Alert>Enrol to track your progress. Lectures and quizzes are open to preview.</Alert>
          )}
          {allIds.length === 0 && <EmptyState icon={ClipboardList} title="Nothing published yet">The instructor has not added any material to this course.</EmptyState>}
          <ContentSection
            title="Lectures"
            items={lectures}
            icon={PlayCircle}
            href={(l) => `/courses/${courseId}/lectures/${l.id}`}
            meta={(l) => {
              const lp = enrollment?.lectureProgress?.[l.id];
              return lp?.duration ? `${Math.min(100, Math.round((lp.position / lp.duration) * 100))}% watched` : l.description ? null : null;
            }}
            completed={completed}
            onToggle={canTrack ? toggle : null}
          />
          <ContentSection
            title="Quizzes"
            items={quizzes}
            icon={ClipboardList}
            href={(q) => `/quizzes/${q.id}`}
            meta={(q) => {
              const mine = data.attempts.filter((a) => a.quizId === q.id);
              const best = mine.length ? Math.max(...mine.map((a) => a.percentage)) : null;
              return `${q.questions.length} questions${best !== null ? ` · best ${best}%` : ''}`;
            }}
            completed={completed}
            onToggle={canTrack ? toggle : null}
          />
          <ContentSection
            title="Assignments"
            items={assignments}
            icon={FileText}
            href={(a) => `/assignments/${a.id}`}
            meta={(a) => {
              const sub = data.submissions.find((s) => s.assignmentId === a.id);
              if (sub?.score !== null && sub?.score !== undefined) return `Graded ${sub.score}/${sub.maxPoints ?? a.maxPoints}`;
              if (sub) return 'Submitted';
              const due = toMillis(a.dueDate);
              return due ? `Due ${formatDate(due, { day: 'numeric', month: 'short' })} (${relativeTime(due)})` : null;
            }}
            completed={completed}
            onToggle={canTrack ? toggle : null}
          />
        </div>
      )}

      {tab === 'discussion' && <Discussion course={{ ...course, id: courseId }} />}
      {tab === 'reviews' && <Reviews courseId={courseId} reviews={reviews} onAdded={reload} canReview={user?.role === 'student' && enrolled} />}
    </div>
  );
}

function ContentSection({ title, items, icon: Icon, href, meta, completed, onToggle }) {
  if (!items.length) return null;
  return (
    <Card>
      <h2 className="border-b border-line px-5 py-3 font-display text-lg font-semibold">{title}</h2>
      <ul className="divide-y divide-line">
        {items.map((item, i) => {
          const done = completed.has(item.id);
          const m = meta?.(item);
          return (
            <li key={item.id} className="flex items-center gap-1 pr-3">
              {onToggle ? (
                <button
                  onClick={() => onToggle(item.id)}
                  className="m-2 rounded-md p-2 hover:bg-sunken"
                  aria-label={done ? `Mark "${item.title}" as not done` : `Mark "${item.title}" as done`}
                  aria-pressed={done}
                >
                  {done ? <CheckCircle2 className="h-5 w-5 text-good" aria-hidden /> : <Circle className="h-5 w-5 text-line-strong" aria-hidden />}
                </button>
              ) : (
                <span className="m-2 w-9 text-center font-mono text-xs text-muted">{String(i + 1).padStart(2, '0')}</span>
              )}
              <Link to={href(item)} className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-3 hover:bg-sunken/60">
                <Icon className={cn('h-5 w-5 shrink-0', done ? 'text-good' : 'text-brand')} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate font-medium', done && 'text-ink-soft')}>{item.title}</span>
                  {m && <span className="block text-xs text-muted">{m}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Discussion({ course }) {
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const posts = useLive((a, set) => a.watchPosts(course.id, set, () => set([])), [course.id]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const threads = useMemo(() => {
    const list = posts ?? [];
    const roots = list.filter((p) => !p.parentId);
    return roots.map((r) => ({
      ...r,
      replies: list.filter((p) => p.parentId === r.id).sort((a, b) => (toMillis(a.createdAt) ?? 0) - (toMillis(b.createdAt) ?? 0)),
    }));
  }, [posts]);

  async function post(e, parentId = null) {
    e.preventDefault();
    const body = parentId ? replyText : text;
    if (!body.trim()) return;
    setBusy(true);
    try {
      await api.addPost(course, { text: body, parentId }, user);
      if (parentId) {
        setReplyText('');
        setReplyTo(null);
      } else setText('');
    } catch (err) {
      toast(friendlyError(err), { tone: 'bad' });
    }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      {user ? (
        <Card className="p-4">
          <form onSubmit={post} className="space-y-3">
            <Textarea label="Ask a question or share an insight" rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
            <div className="flex justify-end">
              <Button type="submit" loading={busy} disabled={!text.trim()}>
                Post
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Alert>
          <Link to="/login" className="font-medium underline">
            Log in
          </Link>{' '}
          to join the discussion.
        </Alert>
      )}
      {posts === undefined ? null : threads.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No questions yet">
          Be the first to start a conversation about this course.
        </EmptyState>
      ) : (
        threads.map((t) => (
          <Card key={t.id} className="p-5">
            <PostBody post={t} />
            {t.replies.length > 0 && (
              <ul className="mt-4 space-y-3 border-l-2 border-line pl-4">
                {t.replies.map((r) => (
                  <li key={r.id}>
                    <PostBody post={r} />
                  </li>
                ))}
              </ul>
            )}
            {user &&
              (replyTo === t.id ? (
                <form onSubmit={(e) => post(e, t.id)} className="mt-4 space-y-2">
                  <Textarea aria-label="Reply" rows={2} value={replyText} onChange={(e) => setReplyText(e.target.value)} autoFocus maxLength={2000} />
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" type="button" onClick={() => setReplyTo(null)}>
                      Cancel
                    </Button>
                    <Button size="sm" type="submit" loading={busy} disabled={!replyText.trim()}>
                      Reply
                    </Button>
                  </div>
                </form>
              ) : (
                <button onClick={() => setReplyTo(t.id)} className="mt-3 text-sm font-medium text-brand hover:underline">
                  Reply
                </button>
              ))}
          </Card>
        ))
      )}
    </div>
  );
}

function PostBody({ post }) {
  return (
    <div className="flex gap-3">
      <Avatar name={post.userName || post.userEmail} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">{post.userName || post.userEmail?.split('@')[0] || 'Learner'}</span>
          {post.isInstructor && (
            <Pill tone="brand">
              <Check className="h-3 w-3" aria-hidden /> Instructor
            </Pill>
          )}
          <span className="text-xs text-muted">{relativeTime(post.createdAt)}</span>
        </div>
        <p className="mt-1 whitespace-pre-wrap text-ink-soft">{post.text}</p>
      </div>
    </div>
  );
}

function Reviews({ courseId, reviews, onAdded, canReview }) {
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const mine = user && reviews.some((r) => r.userId === user.uid);

  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, count: reviews.filter((r) => r.rating === n).length }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.addReview(courseId, { rating, text }, user);
      setRating(0);
      setText('');
      toast('Thanks for your review', { tone: 'good' });
      onAdded();
    } catch (err) {
      toast(friendlyError(err), { tone: 'bad' });
    }
    setBusy(false);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <Card className="h-fit p-5">
        <div className="font-display text-4xl font-semibold tabular">
          {reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : '—'}
        </div>
        <div className="text-sm text-muted">{reviews.length} review{reviews.length === 1 ? '' : 's'}</div>
        <ul className="mt-4 space-y-1.5">
          {dist.map(({ n, count }) => (
            <li key={n} className="flex items-center gap-2 text-xs">
              <span className="w-3 tabular">{n}</span>
              <Star className="h-3 w-3 fill-amber text-amber" aria-hidden />
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
                <span className="block h-full bg-amber" style={{ width: `${reviews.length ? (count / reviews.length) * 100 : 0}%` }} />
              </span>
              <span className="w-5 text-right tabular text-muted">{count}</span>
            </li>
          ))}
        </ul>
      </Card>
      <div className="space-y-4">
        {canReview && !mine && (
          <Card className="p-5">
            <form onSubmit={submit} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">Your rating</span>
                <StarRating value={rating} onChange={setRating} size="h-6 w-6" label="Your rating" />
              </div>
              <Textarea label="Your review" rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
              <div className="flex justify-end">
                <Button type="submit" loading={busy} disabled={!rating || !text.trim()}>
                  Submit review
                </Button>
              </div>
            </form>
          </Card>
        )}
        {reviews.length === 0 ? (
          <EmptyState icon={Star} title="No reviews yet">
            Enrolled learners can leave a review.
          </EmptyState>
        ) : (
          reviews.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex items-center gap-3">
                <Avatar name={r.userName || r.userEmail} />
                <div>
                  <div className="text-sm font-medium">{r.userName || r.userEmail?.split('@')[0] || 'Learner'}</div>
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <StarRating value={r.rating} size="h-3.5 w-3.5" /> {relativeTime(r.createdAt)}
                  </div>
                </div>
              </div>
              <p className="mt-3 text-ink-soft">{r.text}</p>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

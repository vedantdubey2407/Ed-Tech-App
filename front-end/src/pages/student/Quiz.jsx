import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Award, CheckCircle2, Clock, Repeat2, RotateCcw, XCircle } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { Alert, Button, Card, CardHeader, ErrorState, PageSkeleton, Pill, ProgressBar } from '../../components/ui/index.jsx';
import { BarList } from '../../components/learning/index.jsx';
import { scoreQuiz, topicBreakdown, withShuffledOptions } from '../../lib/learning/quiz.js';
import { formatDuration, relativeTime } from '../../lib/learning/time.js';
import { cn, friendlyError } from '../../lib/utils.js';
import NotFound from '../NotFound.jsx';

export default function QuizPage() {
  const { quizId } = useParams();
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(
    async (a) => {
      const quiz = await a.getQuiz(quizId);
      const [course, attempts] = await Promise.all([
        quiz ? a.getCourse(quiz.courseId) : null,
        user ? a.listAttemptsForUser(user.uid).then((all) => all.filter((x) => x.quizId === quizId)) : [],
      ]);
      return { quiz, course, attempts };
    },
    [quizId, user?.uid],
  );
  const [phase, setPhase] = useState('intro'); // intro | taking | done
  const [result, setResult] = useState(null);
  useDocumentTitle(data?.quiz?.title);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  if (!data.quiz) return <NotFound title="Quiz not found" />;
  if (!data.quiz.questions.length) return <NotFound title="This quiz has no questions yet" message="The instructor has not added questions to it." />;

  const back = data.course ? (
    <Link to={`/courses/${data.quiz.courseId}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
      <ArrowLeft className="h-4 w-4" aria-hidden /> {data.course.title}
    </Link>
  ) : null;

  return (
    <div className="mx-auto max-w-3xl">
      {back}
      {phase === 'intro' && <Intro quiz={data.quiz} attempts={data.attempts} onStart={() => setPhase('taking')} />}
      {phase === 'taking' && (
        <Runner
          quiz={data.quiz}
          onFinish={(r) => {
            setResult(r);
            setPhase('done');
          }}
        />
      )}
      {phase === 'done' && (
        <Results
          quiz={data.quiz}
          result={result}
          onRetry={() => {
            setResult(null);
            setPhase('taking');
            reload();
          }}
        />
      )}
    </div>
  );
}

function Intro({ quiz, attempts, onStart }) {
  const { user } = useAuth();
  const topics = [...new Set(quiz.questions.map((q) => q.topic))];
  const best = attempts.length ? Math.max(...attempts.map((a) => a.percentage)) : null;
  return (
    <Card className="p-8">
      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-ink">Quiz</div>
      <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight">{quiz.title}</h1>
      {quiz.description && <p className="mt-2 text-ink-soft">{quiz.description}</p>}
      <dl className="mt-6 grid grid-cols-3 gap-4 border-y border-line py-4 text-sm">
        <div>
          <dt className="text-muted">Questions</dt>
          <dd className="font-display text-2xl font-semibold tabular">{quiz.questions.length}</dd>
        </div>
        <div>
          <dt className="text-muted">Your attempts</dt>
          <dd className="font-display text-2xl font-semibold tabular">{attempts.length}</dd>
        </div>
        <div>
          <dt className="text-muted">Best score</dt>
          <dd className="font-display text-2xl font-semibold tabular">{best === null ? '—' : `${best}%`}</dd>
        </div>
      </dl>
      <div className="mt-5 flex flex-wrap gap-2">
        {topics.map((t) => (
          <Pill key={t}>{t}</Pill>
        ))}
      </div>
      <ul className="mt-6 space-y-1.5 text-sm text-ink-soft">
        <li>• You see the correct answer and an explanation right after each question.</li>
        <li>• Questions you miss are added to your review deck and come back on a spaced schedule.</li>
        <li>
          • Keyboard: press <kbd className="rounded border border-line-strong px-1 font-mono text-xs">1</kbd>–
          <kbd className="rounded border border-line-strong px-1 font-mono text-xs">{Math.min(9, Math.max(...quiz.questions.map((q) => q.options.length)))}</kbd> to answer,{' '}
          <kbd className="rounded border border-line-strong px-1 font-mono text-xs">Enter</kbd> to continue.
        </li>
      </ul>
      {!user && (
        <Alert className="mt-6">
          You are not logged in, so this attempt will not be saved.{' '}
          <Link to="/login" className="font-medium underline">
            Log in
          </Link>
        </Alert>
      )}
      {attempts.length > 0 && <p className="mt-4 text-xs text-muted">Last attempt {relativeTime(attempts[0].completedAt)}.</p>}
      <Button size="lg" className="mt-6" onClick={onStart}>
        {attempts.length ? 'Retake quiz' : 'Start quiz'} <ArrowRight className="h-4 w-4" aria-hidden />
      </Button>
    </Card>
  );
}

function Runner({ quiz: original, onFinish }) {
  // Answer positions are shuffled for every attempt, so learners cannot memorise "it was B".
  const [quiz] = useState(() => withShuffledOptions(original));
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const started = useRef(Date.now());
  const q = quiz.questions[index];
  const chosen = answers[q.id];
  const answered = chosen !== undefined;
  const last = index === quiz.questions.length - 1;

  const choose = useCallback(
    (option) => {
      if (answers[q.id] !== undefined) return;
      setAnswers((a) => ({ ...a, [q.id]: option }));
    },
    [answers, q.id],
  );
  const advance = useCallback(() => {
    if (!answered) return;
    if (last) onFinish({ answers, durationSec: (Date.now() - started.current) / 1000 });
    else setIndex((i) => i + 1);
  }, [answered, last, onFinish, answers]);

  useEffect(() => {
    function onKey(e) {
      if (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= q.options.length) choose(q.options[n - 1]);
      if (e.key === 'Enter') advance();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q, choose, advance]);

  const correct = answered && chosen === q.answer;
  return (
    <Card className="p-6 md:p-8">
      <div className="mb-6 flex items-center justify-between text-sm text-muted">
        <span>
          Question <span className="font-medium text-ink tabular">{index + 1}</span> of {quiz.questions.length}
        </span>
        <Pill>{q.topic}</Pill>
      </div>
      <ProgressBar value={(index + (answered ? 1 : 0)) / quiz.questions.length} className="mb-8" label="Quiz progress" />
      <h2 className="font-display text-2xl font-semibold leading-snug">{q.question}</h2>
      <div className="mt-6 space-y-2.5" role="radiogroup" aria-label="Answer options">
        {q.options.map((opt, i) => {
          const isAnswer = opt === q.answer;
          const isChosen = opt === chosen;
          return (
            <button
              key={opt}
              role="radio"
              aria-checked={isChosen}
              disabled={answered}
              onClick={() => choose(opt)}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left transition-colors',
                !answered && 'border-line bg-surface hover:border-brand hover:bg-brand-soft/40',
                answered && isAnswer && 'border-good bg-good-soft',
                answered && isChosen && !isAnswer && 'border-bad bg-bad-soft',
                answered && !isAnswer && !isChosen && 'border-line bg-surface opacity-60',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs',
                  answered && isAnswer ? 'border-good bg-good text-white' : answered && isChosen ? 'border-bad bg-bad text-white' : 'border-line-strong text-muted',
                )}
              >
                {answered && isAnswer ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : answered && isChosen ? <XCircle className="h-4 w-4" aria-hidden /> : i + 1}
              </span>
              <span className="font-medium">{opt}</span>
            </button>
          );
        })}
      </div>
      {answered && (
        <div className={cn('mt-6 rounded-xl border px-4 py-3', correct ? 'border-good/30 bg-good-soft/60' : 'border-bad/25 bg-bad-soft/60')} role="status">
          <div className="font-semibold">{correct ? 'Correct.' : `Not quite. The answer is "${q.answer}".`}</div>
          {q.explanation && <p className="mt-1 text-sm text-ink-soft">{q.explanation}</p>}
          {!correct && <p className="mt-1 text-xs text-muted">This question will be added to your review deck.</p>}
        </div>
      )}
      <div className="mt-8 flex justify-end">
        <Button size="lg" onClick={advance} disabled={!answered}>
          {last ? 'See results' : 'Next question'} <ArrowRight className="h-4 w-4" aria-hidden />
        </Button>
      </div>
    </Card>
  );
}

function Results({ quiz, result, onRetry }) {
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const scored = scoreQuiz(quiz, result.answers);
  const breakdown = topicBreakdown(scored.responses);
  const [saved, setSaved] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const savedOnce = useRef(false);

  useEffect(() => {
    if (!user || user.role !== 'student' || savedOnce.current) return;
    savedOnce.current = true;
    api
      .saveQuizAttempt(user, quiz, scored, result.durationSec, user)
      .then((r) => {
        setSaved(r);
        r.badges.forEach((b) => toast(`Badge earned: ${b.name}`, { tone: 'good', duration: 6000 }));
      })
      .catch((err) => setSaveError(friendlyError(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const message =
    scored.percentage === 100
      ? 'Perfect score.'
      : scored.percentage >= 75
        ? 'Strong result.'
        : scored.percentage >= 50
          ? 'Solid start. The review deck will help close the gaps.'
          : 'This one was tough. Reviewing the missed questions is the fastest way to improve.';

  return (
    <div className="space-y-6">
      <Card className="p-8 text-center">
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-ink">{quiz.title}</div>
        <div className="mt-3 font-display text-7xl font-semibold tabular text-brand">{scored.percentage}%</div>
        <p className="mt-2 text-ink-soft">
          {scored.score} of {scored.totalQuestions} correct · {message}
        </p>
        <div className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted">
          <Clock className="h-4 w-4" aria-hidden /> {formatDuration(result.durationSec)}
        </div>
        {saveError && (
          <Alert tone="bad" className="mt-4 text-left">
            Your result could not be saved: {saveError}
          </Alert>
        )}
        {saved && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {saved.newCards > 0 && (
              <Pill tone="amber">
                <Repeat2 className="h-3.5 w-3.5" aria-hidden /> {saved.newCards} question{saved.newCards > 1 ? 's' : ''} added to review
              </Pill>
            )}
            {saved.badges.map((b) => (
              <Pill key={b.id} tone="good">
                <Award className="h-3.5 w-3.5" aria-hidden /> {b.name}
              </Pill>
            ))}
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="secondary" onClick={onRetry}>
            <RotateCcw className="h-4 w-4" aria-hidden /> Retake
          </Button>
          {saved?.newCards > 0 && (
            <Button to="/review" variant="amber">
              Review missed questions
            </Button>
          )}
          <Button to={`/courses/${quiz.courseId}`}>Back to course</Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="By topic" subtitle="Weakest first. One quiz is a small sample, so your Progress page combines all attempts." />
        <div className="p-5">
          <BarList
            rows={breakdown.map((t) => ({ label: t.topic, share: t.correct / t.total, highlight: t.correct === t.total, warn: t.correct / t.total < 0.5 }))}
            valueLabel={(r) => {
              const t = breakdown.find((b) => b.topic === r.label);
              return `${t.correct}/${t.total}`;
            }}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Answer review" />
        <ol className="divide-y divide-line">
          {quiz.questions.map((q, i) => {
            const r = scored.responses[i];
            return (
              <li key={q.id} className="flex gap-3 px-5 py-4">
                {r.correct ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-good" aria-label="Correct" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-bad" aria-label="Incorrect" />}
                <div className="min-w-0">
                  <div className="font-medium">
                    {i + 1}. {q.question}
                  </div>
                  <div className="mt-1 text-sm">
                    {!r.correct && <span className="text-bad">Your answer: {r.selected ?? 'none'} · </span>}
                    <span className="text-good">Correct: {q.answer}</span>
                  </div>
                  {q.explanation && <p className="mt-1 text-sm text-muted">{q.explanation}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}

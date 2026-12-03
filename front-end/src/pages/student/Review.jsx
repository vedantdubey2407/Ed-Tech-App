import { useMemo, useState } from 'react';
import { CheckCircle2, PartyPopper, Repeat2, XCircle } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { Button, Card, EmptyState, ErrorState, PageHeader, PageSkeleton, Pill, ProgressBar } from '../../components/ui/index.jsx';
import { dueQueue, reviewCard } from '../../lib/learning/sm2.js';
import { DAY_MS, relativeTime } from '../../lib/learning/time.js';
import { cn, friendlyError } from '../../lib/utils.js';
import { shuffled } from '../../lib/learning/quiz.js';

const MAX_SESSION = 20;

function intervalLabel(days) {
  if (days <= 1) return '1 day';
  if (days < 30) return `${days} days`;
  return `${Math.round(days / 30)} mo`;
}

export default function ReviewPage() {
  useDocumentTitle('Review');
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(
    async (api) => {
      const cards = await api.listReviewCards(user.uid);
      const due = dueQueue(cards).slice(0, MAX_SESSION);
      const quizIds = [...new Set(due.map((c) => c.quizId))];
      const quizzes = Object.fromEntries((await Promise.all(quizIds.map((id) => api.getQuiz(id)))).filter(Boolean).map((q) => [q.id, q]));
      const items = due
        .map((card) => ({ card, quiz: quizzes[card.quizId], question: quizzes[card.quizId]?.questions.find((q) => q.id === card.questionId) }))
        .filter((x) => x.question)
        .map((x) => ({ ...x, order: shuffled(x.question.options) }));
      const upcoming = cards.filter((c) => !due.includes(c)).sort((a, b) => a.due - b.due);
      return { items, total: cards.length, skipped: due.length - items.length, nextDue: upcoming[0]?.due ?? null };
    },
    [user.uid],
  );

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Spaced repetition"
        title="Review"
        description="Questions you missed come back on a schedule set by the SM-2 algorithm: sooner when you struggle, further apart as you remember."
      />
      {data.items.length === 0 ? (
        <EmptyState
          icon={Repeat2}
          title={data.total ? 'All caught up' : 'Your review deck is empty'}
          action={<Button to="/">Back to dashboard</Button>}
        >
          {data.total
            ? `Nothing is due right now. ${data.nextDue ? `Your next card is due ${relativeTime(data.nextDue)}.` : ''}`
            : 'Take a quiz. Any question you get wrong will be added here automatically.'}
        </EmptyState>
      ) : (
        <Session items={data.items} onDone={reload} />
      )}
    </div>
  );
}

function Session({ items, onDone }) {
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]);
  const item = items[i];
  const finished = i >= items.length;

  const previews = useMemo(() => {
    if (!item) return {};
    const now = Date.now();
    return Object.fromEntries([3, 4, 5].map((q) => [q, Math.round((reviewCard(item.card, q, now).due - now) / DAY_MS)]));
  }, [item]);

  async function grade(quality) {
    setBusy(true);
    try {
      const updated = await api.recordReview(user.uid, item.card, quality);
      setLog((l) => [...l, { correct: quality >= 3, interval: updated.interval }]);
      setChosen(null);
      setI((n) => n + 1);
    } catch (err) {
      toast(friendlyError(err), { tone: 'bad' });
    }
    setBusy(false);
  }

  if (finished) {
    const right = log.filter((l) => l.correct).length;
    return (
      <Card className="p-8 text-center">
        <PartyPopper className="mx-auto h-10 w-10 text-amber" aria-hidden />
        <h2 className="mt-3 font-display text-3xl font-semibold">Session complete</h2>
        <p className="mt-2 text-ink-soft">
          You recalled <strong>{right}</strong> of {log.length}. Cards you missed come back tomorrow; the rest are spaced further out.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="secondary" onClick={onDone}>
            Check for more
          </Button>
          <Button to="/">Dashboard</Button>
        </div>
      </Card>
    );
  }

  const { question: q, quiz, card, order } = item;
  const answered = chosen !== null;
  const correct = chosen === q.answer;

  return (
    <Card className="p-6 md:p-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>
          Card <span className="font-medium text-ink tabular">{i + 1}</span> of {items.length}
        </span>
        <div className="flex gap-2">
          <Pill>{q.topic}</Pill>
          <Pill tone={card.lapses > 1 ? 'bad' : 'neutral'}>
            {card.lapses} lapse{card.lapses === 1 ? '' : 's'}
          </Pill>
        </div>
      </div>
      <ProgressBar value={i / items.length} className="mb-8" tone="amber" label="Session progress" />
      <div className="text-xs text-muted">From {quiz.title}</div>
      <h2 className="mt-1 font-display text-2xl font-semibold leading-snug">{q.question}</h2>
      <div className="mt-6 space-y-2.5">
        {order.map((opt) => (
          <button
            key={opt}
            disabled={answered}
            onClick={() => setChosen(opt)}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left font-medium transition-colors',
              !answered && 'border-line hover:border-amber hover:bg-amber-soft/40',
              answered && opt === q.answer && 'border-good bg-good-soft',
              answered && opt === chosen && opt !== q.answer && 'border-bad bg-bad-soft',
              answered && opt !== q.answer && opt !== chosen && 'border-line opacity-60',
            )}
          >
            {answered && opt === q.answer && <CheckCircle2 className="h-5 w-5 text-good" aria-hidden />}
            {answered && opt === chosen && opt !== q.answer && <XCircle className="h-5 w-5 text-bad" aria-hidden />}
            {opt}
          </button>
        ))}
      </div>

      {answered && (
        <div className="mt-6 space-y-5">
          {q.explanation && (
            <div className="rounded-xl bg-sunken px-4 py-3 text-sm text-ink-soft">
              <span className="font-semibold text-ink">{correct ? 'Correct. ' : `The answer is "${q.answer}". `}</span>
              {q.explanation}
            </div>
          )}
          {correct ? (
            <div>
              <div className="mb-2 text-sm font-medium">How easily did you recall it?</div>
              <p className="mb-2 text-xs text-muted">Your rating also changes how quickly this card's future intervals grow (its SM-2 easiness factor).</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  [3, 'Hard'],
                  [4, 'Good'],
                  [5, 'Easy'],
                ].map(([quality, label]) => (
                  <Button key={quality} variant={quality === 4 ? 'primary' : 'secondary'} onClick={() => grade(quality)} disabled={busy} className="h-auto flex-col py-2.5">
                    <span>{label}</span>
                    <span className="text-xs font-normal opacity-75">next in {intervalLabel(previews[quality])}</span>
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <Button className="w-full" onClick={() => grade(1)} loading={busy}>
              Continue (this card comes back tomorrow)
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

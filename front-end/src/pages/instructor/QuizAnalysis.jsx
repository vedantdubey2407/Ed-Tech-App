import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertOctagon, AlertTriangle, ArrowLeft, Info, Pencil } from 'lucide-react';
import { useAuth } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { analyzeQuiz, MIN_RESPONDENTS } from '../../lib/learning/itemAnalysis.js';
import { BarList } from '../../components/learning/index.jsx';
import { Alert, Button, Card, ErrorState, PageHeader, PageSkeleton, Pill, Stat } from '../../components/ui/index.jsx';
import { cn, pct } from '../../lib/utils.js';
import NotFound from '../NotFound.jsx';

const SEVERITY = {
  error: { icon: AlertOctagon, cls: 'text-bad', tone: 'bad' },
  warn: { icon: AlertTriangle, cls: 'text-warn', tone: 'warn' },
  info: { icon: Info, cls: 'text-info', tone: 'info' },
};

function discriminationLabel(d) {
  if (d === null) return { text: '—', tone: 'neutral' };
  if (d < 0) return { text: d.toFixed(2), tone: 'bad' };
  if (d < 0.2) return { text: d.toFixed(2), tone: 'warn' };
  if (d < 0.3) return { text: d.toFixed(2), tone: 'neutral' };
  return { text: d.toFixed(2), tone: 'good' };
}

export default function QuizAnalysis() {
  const { quizId } = useParams();
  const { user } = useAuth();
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const { data, loading, error, reload } = useAsync(
    async (api) => {
      const quiz = await api.getQuiz(quizId);
      if (!quiz) return { quiz: null };
      const [course, attempts] = await Promise.all([api.getCourse(quiz.courseId), api.listAttemptsForQuiz(quizId)]);
      return { quiz, course, attempts, report: analyzeQuiz(quiz, attempts) };
    },
    [quizId],
  );
  useDocumentTitle(data?.quiz ? `Analysis · ${data.quiz.title}` : 'Item analysis');

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageSkeleton />;
  if (!data.quiz) return <NotFound title="Quiz not found" />;

  const { quiz, course, report } = data;
  const isOwner = quiz.instructorId === user.uid || course?.instructorId === user.uid;
  const items = onlyFlagged ? report.items.filter((i) => i.flags.length) : report.items;

  return (
    <div>
      <Link to={`/teach/courses/${quiz.courseId}?tab=quizzes`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {course?.title ?? 'Course'}
      </Link>
      <PageHeader
        eyebrow="Item analysis"
        title={quiz.title}
        description="Classical test theory on each learner's first attempt. Use it to find questions that are miskeyed, ambiguous, too easy or too hard."
        actions={
          isOwner && (
            <Button to={`/teach/quizzes/${quizId}/edit`} variant="secondary">
              <Pencil className="h-4 w-4" aria-hidden /> Edit quiz
            </Button>
          )
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Learners" value={report.respondents} sub="first attempts analysed" />
        <Stat label="Mean score" value={report.meanScore === null ? '—' : pct(report.meanScore)} />
        <Stat
          label="Reliability (KR-20)"
          value={report.kr20 === null ? '—' : report.kr20.toFixed(2)}
          sub={report.kr20 === null ? 'needs 5+ learners' : report.kr20 >= 0.7 ? 'acceptable (≥ 0.70)' : 'below 0.70: scores are noisy'}
          tone={report.kr20 !== null && report.kr20 < 0.5 ? 'bad' : undefined}
        />
        <Stat label="Items flagged" value={report.items.filter((i) => i.flags.some((f) => f.severity !== 'info')).length} sub={`of ${report.items.length}`} />
      </div>

      {!report.reliable && (
        <Alert tone="warn" className="mb-6">
          {report.respondents === 0 ? 'No learners have' : `Only ${report.respondents} learner${report.respondents === 1 ? ' has' : 's have'}`} attempted this quiz. Statistics are withheld until at least {MIN_RESPONDENTS} have,
          because with fewer they mostly reflect chance.
        </Alert>
      )}

      <details className="mb-6 rounded-xl border border-line bg-surface px-5 py-3 text-sm text-ink-soft">
        <summary className="cursor-pointer font-medium text-ink">How to read these numbers</summary>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>
            <strong>Difficulty (p)</strong>: share of learners who answered correctly. Most useful between about 0.3 and 0.9.
          </li>
          <li>
            <strong>Discrimination</strong>: correlation (point-biserial) between getting this item right and the score on the <em>rest</em> of the quiz. Above 0.30
            is good; below 0.20 is weak; <span className="text-bad">negative</span> means stronger learners tend to get it wrong, which usually points to a wrong key or
            an ambiguous question.
          </li>
          <li>
            <strong>Options</strong>: how often each answer was chosen. A wrong option chosen by many learners is a common misconception worth teaching to.
          </li>
          <li>
            <strong>KR-20</strong>: internal consistency of the whole quiz (0–1).
          </li>
        </ul>
      </details>

      <label className="mb-4 inline-flex items-center gap-2 text-sm">
        <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
        Show only flagged questions
      </label>

      <div className="space-y-4">
        {items.map((item) => {
          const n = quiz.questions.findIndex((q) => q.id === item.questionId) + 1;
          const d = discriminationLabel(item.discrimination);
          const worst = item.flags.find((f) => f.severity === 'error') ?? item.flags.find((f) => f.severity === 'warn');
          return (
            <Card key={item.questionId} className={cn('p-5', worst?.severity === 'error' && 'border-bad/40')}>
              <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="font-mono">Q{n}</span>
                    <Pill>{item.topic}</Pill>
                    <span>{item.respondents} responses</span>
                  </div>
                  <h3 className="mt-2 font-medium">{item.question}</h3>
                  <div className="mt-4">
                    <BarList
                      rows={item.distractors.map((o) => ({
                        label: o.option,
                        share: o.share,
                        highlight: o.isAnswer,
                        warn: !o.isAnswer && o.share > 0.25,
                        tag: o.isAnswer ? 'correct' : undefined,
                      }))}
                      valueLabel={(r) => `${pct(r.share)}`}
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-sunken p-3">
                      <div className="text-xs text-muted">Difficulty (p)</div>
                      <div className="font-display text-2xl font-semibold tabular">{item.p === null ? '—' : item.p.toFixed(2)}</div>
                    </div>
                    <div className="rounded-lg bg-sunken p-3">
                      <div className="text-xs text-muted">Discrimination</div>
                      <div className={cn('font-display text-2xl font-semibold tabular', d.tone === 'bad' && 'text-bad', d.tone === 'warn' && 'text-warn', d.tone === 'good' && 'text-good')}>
                        {d.text}
                      </div>
                    </div>
                  </div>
                  {item.flags.length > 0 ? (
                    <ul className="space-y-2">
                      {item.flags.map((f) => {
                        const S = SEVERITY[f.severity];
                        return (
                          <li key={f.text} className="flex gap-2 text-sm">
                            <S.icon className={cn('mt-0.5 h-4 w-4 shrink-0', S.cls)} aria-hidden />
                            <span>{f.text}</span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    item.reliable && <p className="text-sm text-good">No issues detected.</p>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

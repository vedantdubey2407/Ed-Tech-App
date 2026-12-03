import { ArrowRight, BarChart3, Repeat2, ShieldCheck, Target } from 'lucide-react';
import { Button, Card, Pill } from '../components/ui/index.jsx';
import { ConfidenceBar } from '../components/learning/index.jsx';
import { useDocumentTitle } from '../hooks/useAsync.js';

const PILLARS = [
  {
    icon: Repeat2,
    title: 'Missed questions come back',
    body: 'Every quiz question you get wrong becomes a review card, scheduled with the SM-2 spaced-repetition algorithm so it returns just before you would forget it.',
  },
  {
    icon: Target,
    title: 'Mastery with honest error bars',
    body: 'Topic mastery is an estimate with a 90% confidence range, weighted toward your recent answers. With too few answers, EduVerse says so instead of guessing.',
  },
  {
    icon: BarChart3,
    title: 'Instructors see which questions fail',
    body: 'Classical item analysis (difficulty, discrimination, distractor choice, KR-20 reliability) flags miskeyed, ambiguous or too-easy questions automatically.',
  },
  {
    icon: ShieldCheck,
    title: 'Early warnings with reasons',
    body: 'Rule-based flags show which learners are slipping (inactivity, missed deadlines, falling scores) and spell out exactly why each one was flagged.',
  },
];

export default function Landing() {
  useDocumentTitle(null);
  return (
    <div className="-mt-2 space-y-20">
      <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Pill tone="amber" className="mb-5">
            Courses · quizzes · assignments · learning analytics
          </Pill>
          <h1 className="font-display text-5xl font-semibold leading-[1.02] tracking-tight md:text-6xl">
            Learn what <span className="italic text-brand">sticks</span>,
            <br />
            not just what you watched.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-soft">
            EduVerse turns every quiz answer into evidence. It schedules reviews of what you missed, estimates how well you know each topic, and tells you what to do
            next and why.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button to="/signup" size="lg">
              Create a free account <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
            <Button to="/courses" size="lg" variant="secondary">
              Browse courses
            </Button>
          </div>
        </div>

        <Card className="relative overflow-hidden p-6">
          <div className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted">How mastery is shown</div>
          <p className="mb-5 text-sm text-muted">An illustration of the estimate a learner sees for each topic.</p>
          {[
            { topic: 'Linear equations', p: 0.86, low: 0.72, high: 0.94, n: 21, label: 'Proficient', tone: 'info' },
            { topic: 'Quadratics', p: 0.58, low: 0.36, high: 0.77, n: 9, label: 'Needs work', tone: 'bad' },
            { topic: 'Graphs and slope', p: 1, low: 0.46, high: 1, n: 2, label: 'Not enough data', tone: 'neutral' },
          ].map((m) => (
            <div key={m.topic} className="mb-5 last:mb-0">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <div className="font-medium">{m.topic}</div>
                  <div className="text-xs text-muted tabular">
                    {Math.round(m.p * 100)}% · range {Math.round(m.low * 100)}–{Math.round(m.high * 100)}% · {m.n} answers
                  </div>
                </div>
                <Pill tone={m.tone}>{m.label}</Pill>
              </div>
              <ConfidenceBar p={m.n < 3 ? NaN : m.p} low={m.low} high={m.high} />
            </div>
          ))}
          <p className="mt-6 border-t border-line pt-4 text-xs text-muted">
            The shaded band is the uncertainty. A topic only counts as mastered when even the low end of the band is high.
          </p>
        </Card>
      </section>

      <section>
        <h2 className="font-display text-3xl font-semibold tracking-tight">What is under the hood</h2>
        <p className="mt-2 max-w-2xl text-ink-soft">No black boxes. Every number in EduVerse comes from a published method you can check.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {PILLARS.map(({ icon: Icon, title, body }) => (
            <Card key={title} className="p-6">
              <Icon className="h-6 w-6 text-brand" aria-hidden />
              <h3 className="mt-3 font-display text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-ink-soft">{body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="rounded-[20px] bg-ink px-8 py-12 text-paper md:px-12">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-3xl font-semibold">Teaching a course?</h2>
            <p className="mt-2 max-w-xl text-paper/70">
              Sign up as an instructor to publish lectures, build quizzes with explanations, grade with rubric points and see exactly where your class is stuck.
            </p>
          </div>
          <Button to="/signup?role=instructor" variant="amber" size="lg">
            Start teaching
          </Button>
        </div>
      </section>
    </div>
  );
}

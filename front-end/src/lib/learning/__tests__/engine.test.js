import { describe, it, expect } from 'vitest';
import { wilsonInterval, pointBiserial, linearSlope, stdDev } from '../stats.js';
import { reviewCard, newCard, dueQueue, cardsFromAttempt, cardId, MIN_EASINESS } from '../sm2.js';
import { normalizeQuiz, validateQuizDraft, scoreQuiz, topicBreakdown, cleanQuizDraft } from '../quiz.js';
import { topicMastery, scoreTrend, learningStreak } from '../mastery.js';
import { analyzeQuiz, firstAttempts, kr20 } from '../itemAnalysis.js';
import { assessLearnerRisk } from '../risk.js';
import { recommendNextSteps } from '../recommendations.js';
import { toMillis, DAY_MS } from '../time.js';

const NOW = Date.UTC(2026, 11, 3, 12);

describe('stats', () => {
  it('Wilson interval matches a reference value', () => {
    // 8/10 at 95%: reference interval (0.4902, 0.9433)
    const { p, low, high } = wilsonInterval(8, 10, 1.96);
    expect(p).toBe(0.8);
    expect(low).toBeCloseTo(0.4902, 3);
    expect(high).toBeCloseTo(0.9433, 3);
  });

  it('Wilson interval narrows as evidence grows', () => {
    const small = wilsonInterval(4, 5);
    const big = wilsonInterval(80, 100);
    expect(big.high - big.low).toBeLessThan(small.high - small.low);
  });

  it('Wilson interval with no trials is the full range', () => {
    expect(wilsonInterval(0, 0)).toMatchObject({ low: 0, high: 1 });
  });

  it('point-biserial is +1 for a perfectly discriminating item and null without variance', () => {
    expect(pointBiserial([1, 1, 0, 0], [10, 10, 0, 0])).toBeCloseTo(1, 6);
    expect(pointBiserial([1, 1, 0, 0], [0, 0, 10, 10])).toBeCloseTo(-1, 6);
    expect(pointBiserial([1, 1, 1, 1], [1, 2, 3, 4])).toBeNull();
    expect(pointBiserial([1, 0], [3, 3])).toBeNull();
  });

  it('linear slope and std dev', () => {
    expect(linearSlope([0, 1, 2], [10, 20, 30])).toBeCloseTo(10);
    expect(linearSlope([1], [1])).toBeNull();
    expect(stdDev([2, 4, 4, 4, 5, 5, 7, 9])).toBe(2);
  });
});

describe('time', () => {
  it('normalises timestamp shapes', () => {
    expect(toMillis({ seconds: 10, nanoseconds: 5e6 })).toBe(10005);
    expect(toMillis({ toMillis: () => 42 })).toBe(42);
    expect(toMillis(new Date(7))).toBe(7);
    expect(toMillis('nope')).toBeNull();
    expect(toMillis(null)).toBeNull();
  });
});

describe('SM-2 spaced repetition', () => {
  const base = newCard({ id: 'c', quizId: 'q', questionId: 'a', now: NOW });

  it('follows the 1 → 6 → interval×EF schedule for perfect recalls', () => {
    const r1 = reviewCard(base, 5, NOW);
    const r2 = reviewCard(r1, 5, NOW);
    const r3 = reviewCard(r2, 5, NOW);
    expect([r1.interval, r2.interval, r3.interval]).toEqual([1, 6, Math.round(6 * r2.easiness)]);
    expect(r1.easiness).toBeCloseTo(2.6);
    expect(r3.due).toBe(NOW + r3.interval * DAY_MS);
  });

  it('resets repetitions and records a lapse on failure', () => {
    const learned = reviewCard(reviewCard(base, 5, NOW), 5, NOW);
    const failed = reviewCard(learned, 1, NOW);
    expect(failed.repetitions).toBe(0);
    expect(failed.interval).toBe(1);
    expect(failed.lapses).toBe(1);
    expect(failed.easiness).toBeLessThan(learned.easiness);
  });

  it('never lets easiness fall below 1.3', () => {
    let c = base;
    for (let i = 0; i < 20; i++) c = reviewCard(c, 0, NOW);
    expect(c.easiness).toBe(MIN_EASINESS);
  });

  it('rejects invalid quality', () => {
    expect(() => reviewCard(base, 6, NOW)).toThrow(RangeError);
    expect(() => reviewCard(base, 2.5, NOW)).toThrow(RangeError);
  });

  it('dueQueue returns only due cards, most overdue first', () => {
    const cards = [
      { id: 'a', due: NOW - 1000, easiness: 2.5 },
      { id: 'b', due: NOW + DAY_MS, easiness: 2.5 },
      { id: 'c', due: NOW - DAY_MS, easiness: 2.5 },
    ];
    expect(dueQueue(cards, NOW).map((c) => c.id)).toEqual(['c', 'a']);
  });

  it('cardsFromAttempt creates cards for misses and reviews existing cards answered correctly', () => {
    const existing = [{ ...newCard({ id: cardId('quiz1', 'q2'), quizId: 'quiz1', questionId: 'q2', now: NOW - 5 * DAY_MS }) }];
    const attempt = {
      quizId: 'quiz1',
      courseId: 'math',
      responses: [
        { questionId: 'q1', topic: 'Algebra', correct: false },
        { questionId: 'q2', topic: 'Algebra', correct: true },
        { questionId: 'q3', topic: 'Algebra', correct: true },
      ],
    };
    const changed = cardsFromAttempt(existing, attempt, NOW);
    expect(changed).toHaveLength(2);
    const missed = changed.find((c) => c.questionId === 'q1');
    expect(missed.due).toBe(NOW);
    expect(missed.courseId).toBe('math');
    const reviewed = changed.find((c) => c.questionId === 'q2');
    expect(reviewed.repetitions).toBe(1);
    expect(reviewed.due).toBeGreaterThan(NOW);
  });
});

describe('quiz model', () => {
  const legacy = {
    id: 'math-algebra',
    title: 'Algebra Basics Quiz',
    questions: [
      { question: '2x + 3 = 11', options: ['3', '4'], answer: '4' },
      { question: '3(x+2) - 2x', options: ['x + 6', 'x'], answer: 'x + 6', topic: 'Expressions' },
    ],
  };

  it('normalises legacy quizzes with stable ids and topics', () => {
    const q = normalizeQuiz(legacy);
    expect(q.questions.map((x) => x.id)).toEqual(['q0', 'q1']);
    expect(q.questions[0].topic).toBe('Algebra Basics Quiz');
    expect(q.questions[1].topic).toBe('Expressions');
  });

  it('scores answers and builds a topic breakdown, weakest first', () => {
    const q = normalizeQuiz(legacy);
    const r = scoreQuiz(q, { q0: '4', q1: 'x' });
    expect(r).toMatchObject({ score: 1, totalQuestions: 2, percentage: 50 });
    expect(r.responses[1]).toMatchObject({ selected: 'x', correct: false });
    expect(topicBreakdown(r.responses)[0].topic).toBe('Expressions');
  });

  it('treats unanswered questions as incorrect', () => {
    const r = scoreQuiz(normalizeQuiz(legacy), {});
    expect(r.score).toBe(0);
    expect(r.responses[0].selected).toBeNull();
  });

  it('validates drafts and reports every problem', () => {
    const bad = validateQuizDraft({
      title: '',
      courseId: '',
      questions: [{ question: '', options: ['a', 'A', ''], answer: 'z' }],
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.join(' ')).toMatch(/title/);
    expect(bad.errors.join(' ')).toMatch(/course/);
    expect(bad.errors.join(' ')).toMatch(/identical/);
    expect(bad.errors.join(' ')).toMatch(/correct/);

    const good = { title: 'T', courseId: 'c', questions: [{ question: 'Q?', options: ['a', 'b', ' '], answer: 'b', topic: '' }] };
    expect(validateQuizDraft(good).valid).toBe(true);
    expect(cleanQuizDraft(good).questions[0]).toMatchObject({ options: ['a', 'b'], topic: 'General', id: 'q1' });
  });
});

describe('mastery', () => {
  const attempt = (correct, total, daysAgo, topic = 'Algebra') => ({
    courseId: 'math',
    completedAt: NOW - daysAgo * DAY_MS,
    percentage: Math.round((correct / total) * 100),
    responses: Array.from({ length: total }, (_, i) => ({ topic, correct: i < correct })),
  });

  it('reports "Not enough data" with too few answers', () => {
    const [m] = topicMastery([attempt(2, 2, 0)], { now: NOW });
    expect(m.level.key).toBe('insufficient');
  });

  it('classifies on the lower bound, so high scores need enough evidence', () => {
    const [few] = topicMastery([attempt(4, 4, 0)], { now: NOW });
    const [many] = topicMastery([attempt(30, 30, 0)], { now: NOW });
    expect(few.p).toBe(1);
    expect(few.level.key).not.toBe('mastered');
    expect(many.level.key).toBe('mastered');
  });

  it('weights recent answers more than old ones', () => {
    const recentGood = topicMastery([attempt(0, 10, 120), attempt(10, 10, 0)], { now: NOW })[0];
    const recentBad = topicMastery([attempt(10, 10, 120), attempt(0, 10, 0)], { now: NOW })[0];
    expect(recentGood.p).toBeGreaterThan(0.85);
    expect(recentBad.p).toBeLessThan(0.15);
  });

  it('sorts weakest topic first', () => {
    const m = topicMastery([attempt(9, 10, 0, 'Strong'), attempt(2, 10, 0, 'Weak')], { now: NOW });
    expect(m.map((x) => x.topic)).toEqual(['Weak', 'Strong']);
  });

  it('needs at least 3 attempts for a trend', () => {
    expect(scoreTrend([attempt(1, 2, 2), attempt(2, 2, 1)])).toBeNull();
    const t = scoreTrend([attempt(10, 10, 3), attempt(7, 10, 2), attempt(4, 10, 1)]);
    expect(t.slope).toBeCloseTo(-30);
  });

  it('counts a streak ending today or yesterday', () => {
    expect(learningStreak([NOW, NOW - DAY_MS, NOW - 2 * DAY_MS, NOW - 4 * DAY_MS], NOW)).toBe(3);
    expect(learningStreak([NOW - DAY_MS, NOW - 2 * DAY_MS], NOW)).toBe(2);
    expect(learningStreak([NOW - 3 * DAY_MS], NOW)).toBe(0);
  });
});

describe('item analysis', () => {
  const quiz = normalizeQuiz({
    title: 'Q',
    questions: [
      { id: 'good', question: 'g', options: ['A', 'B', 'C'], answer: 'A' },
      { id: 'flipped', question: 'f', options: ['A', 'B'], answer: 'A' },
      { id: 'filler', question: 'x', options: ['A', 'B'], answer: 'A' },
      { id: 'filler2', question: 'y', options: ['A', 'B'], answer: 'A' },
    ],
  });
  // 6 learners. 'good' tracks ability; 'flipped' is answered right only by the weakest.
  const ability = [3, 3, 2, 1, 0, 0];
  const attempts = ability.map((a, i) => ({
    userId: `u${i}`,
    completedAt: NOW,
    responses: [
      { questionId: 'good', correct: a >= 2, selected: a >= 2 ? 'A' : 'B' },
      { questionId: 'flipped', correct: a === 0, selected: a === 0 ? 'A' : 'B' },
      { questionId: 'filler', correct: a >= 1, selected: a >= 1 ? 'A' : 'B' },
      { questionId: 'filler2', correct: a >= 3, selected: a >= 3 ? 'A' : 'B' },
    ],
  }));

  it('computes difficulty, discrimination and distractors', () => {
    const r = analyzeQuiz(quiz, attempts);
    expect(r.respondents).toBe(6);
    const good = r.items.find((i) => i.questionId === 'good');
    const flipped = r.items.find((i) => i.questionId === 'flipped');
    expect(good.p).toBeCloseTo(0.5);
    expect(good.discrimination).toBeGreaterThan(0.5);
    expect(flipped.discrimination).toBeLessThan(0);
    expect(flipped.flags.some((f) => f.severity === 'error')).toBe(true);
    expect(good.distractors.find((d) => d.option === 'C').count).toBe(0);
  });

  it('only uses each learner\'s first attempt', () => {
    const extra = { userId: 'u4', completedAt: NOW + DAY_MS, responses: [] };
    expect(firstAttempts([...attempts, extra])).toHaveLength(6);
  });

  it('withholds statistics below the minimum sample size', () => {
    const r = analyzeQuiz(quiz, attempts.slice(0, 3));
    expect(r.reliable).toBe(false);
    expect(r.kr20).toBeNull();
    expect(r.items[0].discrimination).toBeNull();
    expect(r.items[0].flags).toEqual([]);
  });

  it('KR-20 is 1 for perfectly consistent items and null without variance', () => {
    const items = [{ p: 0.5 }, { p: 0.5 }];
    expect(kr20(items, [0, 0, 2, 2], 2)).toBeCloseTo(1);
    expect(kr20(items, [1, 1, 1, 1], 2)).toBeNull();
  });
});

describe('risk flags', () => {
  it('raises a high flag with readable reasons', () => {
    const r = assessLearnerRisk({
      now: NOW,
      enrollment: { enrolledAt: NOW - 30 * DAY_MS, lastActivityAt: NOW - 20 * DAY_MS, completedContent: [] },
      attempts: [
        { quizId: 'a', percentage: 30, completedAt: NOW - 25 * DAY_MS },
        { quizId: 'b', percentage: 20, completedAt: NOW - 21 * DAY_MS },
      ],
      assignments: [{ id: 'x', dueDate: NOW - DAY_MS }],
      submissions: [],
      totalItems: 10,
    });
    expect(r.level).toBe('high');
    expect(r.reasons.join(' ')).toMatch(/No activity for 20 days/);
    expect(r.reasons.join(' ')).toMatch(/average is 25%/);
    expect(r.reasons.join(' ')).toMatch(/past due/);
  });

  it('stays low for an active, on-track learner', () => {
    const r = assessLearnerRisk({
      now: NOW,
      enrollment: { enrolledAt: NOW - 3 * DAY_MS, lastActivityAt: NOW, completedContent: ['a', 'b'] },
      attempts: [{ quizId: 'a', percentage: 90, completedAt: NOW }],
      assignments: [{ id: 'x', dueDate: NOW + DAY_MS }],
      totalItems: 4,
    });
    expect(r).toMatchObject({ level: 'low', reasons: [] });
  });

  it('uses first attempts so retakes do not hide a low score', () => {
    const r = assessLearnerRisk({
      now: NOW,
      enrollment: { enrolledAt: NOW, lastActivityAt: NOW },
      attempts: [
        { quizId: 'a', percentage: 20, completedAt: NOW - 2000 },
        { quizId: 'a', percentage: 100, completedAt: NOW - 1000 },
        { quizId: 'b', percentage: 30, completedAt: NOW },
      ],
    });
    expect(r.quizAverage).toBe(25);
  });
});

describe('recommendations', () => {
  it('ranks an urgent assignment above due reviews above lectures, each with a reason', () => {
    const recs = recommendNextSteps({
      now: NOW,
      reviewCards: [{ id: 'c', due: NOW - 2 * DAY_MS, easiness: 2.5 }],
      assignments: [{ id: 'as1', title: 'Essay', dueDate: NOW + DAY_MS / 2 }],
      enrollments: [{ courseId: 'm', courseTitle: 'Math', completedContent: [], lastActivityAt: NOW, lectures: [{ id: 'l1', title: 'Intro' }] }],
    });
    expect(recs.map((r) => r.kind)).toEqual(['assignment', 'review', 'lecture']);
    expect(recs.every((r) => r.why.length > 0)).toBe(true);
    expect(recs[1].why).toMatch(/2 days overdue/);
  });

  it('skips assignments already submitted', () => {
    const recs = recommendNextSteps({
      now: NOW,
      assignments: [{ id: 'as1', title: 'Essay', dueDate: NOW + DAY_MS }],
      submissions: [{ assignmentId: 'as1' }],
    });
    expect(recs).toEqual([]);
  });
});

describe('discrimination confidence intervals', () => {
  it('Fisher-z interval is symmetric in z-space and narrows with n', async () => {
    const { correlationInterval } = await import('../stats.js');
    const small = correlationInterval(0.1, 10);
    const big = correlationInterval(0.1, 400);
    expect(small.low).toBeLessThan(0.1);
    expect(small.high).toBeGreaterThan(0.1);
    expect(big.high - big.low).toBeLessThan(small.high - small.low);
    expect(correlationInterval(0.5, 3)).toBeNull();
  });

  it('does not call an item weak when the small sample cannot tell', () => {
    // 8 learners; the item has r near 0 but the interval is wide.
    const q = normalizeQuiz({
      title: 'T',
      questions: [
        { id: 'a', question: 'a', options: ['x', 'y'], answer: 'x' },
        { id: 'b', question: 'b', options: ['x', 'y'], answer: 'x' },
        { id: 'c', question: 'c', options: ['x', 'y'], answer: 'x' },
      ],
    });
    const pattern = [
      [1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 0],
      [0, 0, 1], [1, 1, 1], [0, 0, 0], [0, 1, 0],
    ];
    const attempts = pattern.map((row, i) => ({
      userId: `u${i}`,
      completedAt: NOW,
      responses: row.map((c, k) => ({ questionId: ['a', 'b', 'c'][k], correct: Boolean(c), selected: c ? 'x' : 'y' })),
    }));
    const r = analyzeQuiz(q, attempts);
    for (const item of r.items) {
      if (item.discrimination !== null && item.discrimination < 0.2) {
        expect(item.flags.some((f) => f.severity === 'warn' && /Weak/.test(f.text))).toBe(false);
      }
    }
  });
});

describe('option shuffling', () => {
  it('keeps the same options and answer, only the order changes', async () => {
    const { withShuffledOptions, shuffled } = await import('../quiz.js');
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const q = normalizeQuiz({ title: 'T', questions: [{ question: 'x', options: ['a', 'b', 'c', 'd'], answer: 'a' }] });
    const s = withShuffledOptions(q, rand);
    expect([...s.questions[0].options].sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(s.questions[0].answer).toBe('a');
    expect(q.questions[0].options).toEqual(['a', 'b', 'c', 'd']); // input untouched
    const positions = new Set(Array.from({ length: 40 }, () => shuffled(['a', 'b', 'c', 'd'], rand).indexOf('a')));
    expect(positions.size).toBe(4);
  });

  it('sorts topics without enough evidence after assessed ones', () => {
    const m = topicMastery(
      [{ completedAt: NOW, responses: [{ topic: 'Thin', correct: false }, ...Array.from({ length: 12 }, () => ({ topic: 'Solid', correct: true }))] }],
      { now: NOW },
    );
    expect(m.map((x) => x.topic)).toEqual(['Solid', 'Thin']);
  });
});

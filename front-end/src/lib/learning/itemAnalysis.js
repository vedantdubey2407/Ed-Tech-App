import { mean, pointBiserial, correlationInterval } from './stats.js';
import { toMillis } from './time.js';

/**
 * Classical Test Theory item analysis for one quiz.
 *
 *  - Difficulty index p: share of learners who answered the item correctly.
 *  - Discrimination: corrected point-biserial correlation between the item
 *    and the learner's score on the REST of the quiz (the item itself is
 *    excluded, otherwise every item correlates with itself).
 *  - Distractor analysis: how often each option was chosen.
 *
 * Only each learner's FIRST attempt is used, so retakes after seeing the
 * answers do not inflate the statistics.
 *
 * Discrimination estimates are very noisy in small classes, so flags use a
 * 90% confidence interval (Fisher z) rather than the point estimate alone:
 * an item is only called weak or negative when the whole interval says so.
 */

export const MIN_RESPONDENTS = 5;

export function firstAttempts(attempts) {
  const byUser = new Map();
  for (const a of attempts) {
    const prev = byUser.get(a.userId);
    if (!prev || (toMillis(a.completedAt) ?? 0) < (toMillis(prev.completedAt) ?? 0)) byUser.set(a.userId, a);
  }
  return [...byUser.values()];
}

function flagsFor({ p, discrimination, ci, n, distractors, answer }) {
  const flags = [];
  if (n < MIN_RESPONDENTS) return flags;
  if (p < 0.3) flags.push({ severity: 'warn', text: 'Very hard: fewer than 30% answered correctly.' });
  if (p > 0.9) flags.push({ severity: 'info', text: 'Very easy: over 90% answered correctly; it may not tell learners apart.' });
  if (discrimination !== null && ci) {
    if (discrimination < 0 && ci.high < 0.1) {
      flags.push({
        severity: 'error',
        text: 'Negative discrimination: stronger learners got this wrong more often than weaker ones. Check the answer key and wording.',
      });
    } else if (discrimination < 0.2 && ci.high < 0.3) {
      flags.push({ severity: 'warn', text: 'Weak discrimination: the item barely separates stronger from weaker learners.' });
    } else if (discrimination < 0.2) {
      flags.push({
        severity: 'info',
        text: `Discrimination looks low (${discrimination.toFixed(2)}), but with ${n} learners the 90% range is ${ci.low.toFixed(2)} to ${ci.high.toFixed(2)}, so this may be chance.`,
      });
    }
  }
  const popularWrong = distractors.find((d) => d.option !== answer && d.share > 0.4);
  if (popularWrong) {
    flags.push({
      severity: 'warn',
      text: `"${popularWrong.option}" was chosen by ${Math.round(popularWrong.share * 100)}% of learners: either a common misconception worth teaching to, or the option is also defensible. Check the wording.`,
    });
  }
  const unused = distractors.filter((d) => d.option !== answer && d.count === 0);
  if (unused.length && n >= 10) {
    flags.push({ severity: 'info', text: `${unused.length} option(s) were never chosen; consider more plausible distractors.` });
  }
  return flags;
}

/**
 * @param {object} quiz normalised quiz
 * @param {Array} attempts all attempts at this quiz (any users)
 */
export function analyzeQuiz(quiz, attempts) {
  const firsts = firstAttempts(attempts).filter((a) => Array.isArray(a.responses) && a.responses.length);
  const n = firsts.length;

  const perLearner = firsts.map((a) => {
    const map = new Map(a.responses.map((r) => [r.questionId, r]));
    return { map, total: a.responses.filter((r) => r.correct).length };
  });

  const items = quiz.questions.map((q) => {
    const answeredBy = perLearner.filter((l) => l.map.has(q.id));
    const itemScores = answeredBy.map((l) => (l.map.get(q.id).correct ? 1 : 0));
    const restScores = answeredBy.map((l, i) => l.total - itemScores[i]);
    const count = answeredBy.length;
    const p = count ? mean(itemScores) : null;
    const discrimination = count >= MIN_RESPONDENTS ? pointBiserial(itemScores, restScores) : null;
    const ci = correlationInterval(discrimination, count);

    const optionCounts = new Map(q.options.map((o) => [o, 0]));
    let skipped = 0;
    for (const l of answeredBy) {
      const sel = l.map.get(q.id).selected;
      if (sel === null || sel === undefined) skipped += 1;
      else optionCounts.set(sel, (optionCounts.get(sel) ?? 0) + 1);
    }
    const distractors = [...optionCounts.entries()].map(([option, c]) => ({
      option,
      count: c,
      share: count ? c / count : 0,
      isAnswer: option === q.answer,
    }));

    return {
      questionId: q.id,
      question: q.question,
      topic: q.topic,
      answer: q.answer,
      respondents: count,
      p,
      discrimination,
      discriminationCI: ci,
      distractors,
      skipped,
      reliable: count >= MIN_RESPONDENTS,
      flags: flagsFor({ p, discrimination, ci, n: count, distractors, answer: q.answer }),
    };
  });

  const totals = perLearner.map((l) => l.total);
  const k = quiz.questions.length;
  return {
    respondents: n,
    reliable: n >= MIN_RESPONDENTS,
    meanScore: n ? mean(totals) / k : null,
    kr20: n >= MIN_RESPONDENTS ? kr20(items, totals, k) : null,
    items,
  };
}

/**
 * Kuder–Richardson 20: internal-consistency reliability for dichotomous items.
 * KR-20 = k/(k-1) * (1 - Σ p q / σ²). Values above ~0.7 are conventionally acceptable.
 */
export function kr20(items, totals, k) {
  if (k < 2 || totals.length < 2) return null;
  const m = mean(totals);
  const variance = totals.reduce((acc, t) => acc + (t - m) ** 2, 0) / totals.length;
  if (variance === 0) return null;
  const sumPQ = items.reduce((acc, it) => acc + (it.p ?? 0) * (1 - (it.p ?? 0)), 0);
  return (k / (k - 1)) * (1 - sumPQ / variance);
}

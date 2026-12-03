import { wilsonInterval, linearSlope } from './stats.js';
import { toMillis, DAY_MS } from './time.js';

/**
 * Topic mastery from a learner's quiz responses.
 *
 * Each response is a Bernoulli trial. Recent answers matter more than old
 * ones, so each response is weighted by exp(-age / halfLife * ln2). The
 * effective successes and trials feed a Wilson score interval, giving a
 * point estimate plus an honest uncertainty band. With few answers the
 * band is wide and the level is reported as "Not enough data".
 */

export const MASTERY_LEVELS = [
  { key: 'insufficient', label: 'Not enough data', min: -1 },
  { key: 'struggling', label: 'Needs work', min: 0 },
  { key: 'developing', label: 'Developing', min: 0.5 },
  { key: 'proficient', label: 'Proficient', min: 0.7 },
  { key: 'mastered', label: 'Mastered', min: 0.85 },
];

export const MIN_EFFECTIVE_TRIALS = 3;

export function classifyMastery({ low, effectiveTrials }) {
  if (effectiveTrials < MIN_EFFECTIVE_TRIALS) return MASTERY_LEVELS[0];
  // Classify on the LOWER bound: we only call a topic mastered when we are
  // reasonably confident, not merely when the point estimate is high.
  let level = MASTERY_LEVELS[1];
  for (const l of MASTERY_LEVELS.slice(1)) if (low >= l.min) level = l;
  return level;
}

/**
 * @param {Array} attempts quiz attempts with { completedAt, responses: [{topic, correct}] }
 * @param {{ now?: number, halfLifeDays?: number }} opts
 * @returns {Array<{topic, p, low, high, effectiveTrials, answered, level}>} weakest first
 */
export function topicMastery(attempts, { now = Date.now(), halfLifeDays = 30 } = {}) {
  const byTopic = new Map();
  for (const a of attempts) {
    const t = toMillis(a.completedAt) ?? now;
    const ageDays = Math.max(0, (now - t) / DAY_MS);
    const w = Math.pow(0.5, ageDays / halfLifeDays);
    for (const r of a.responses ?? []) {
      const key = r.topic || 'General';
      const acc = byTopic.get(key) ?? { topic: key, s: 0, n: 0, answered: 0, courseIds: new Set() };
      acc.n += w;
      if (r.correct) acc.s += w;
      acc.answered += 1;
      if (a.courseId) acc.courseIds.add(a.courseId);
      byTopic.set(key, acc);
    }
  }
  return [...byTopic.values()]
    .map(({ topic, s, n, answered, courseIds }) => {
      const { p, low, high } = wilsonInterval(s, n);
      const effectiveTrials = n;
      return {
        topic,
        p,
        low,
        high,
        effectiveTrials,
        answered,
        courseIds: [...courseIds],
        level: classifyMastery({ low, effectiveTrials }),
      };
    })
    // Weakest assessed topics first; topics without enough evidence go last.
    .sort((a, b) => (a.level.key === 'insufficient') - (b.level.key === 'insufficient') || a.low - b.low);
}

/**
 * Score trend across attempts (percentage points per attempt), oldest→newest.
 * Returns null with fewer than 3 attempts — two points are not a trend.
 */
export function scoreTrend(attempts) {
  const sorted = [...attempts]
    .filter((a) => Number.isFinite(a.percentage))
    .sort((a, b) => (toMillis(a.completedAt) ?? 0) - (toMillis(b.completedAt) ?? 0));
  if (sorted.length < 3) return null;
  const slope = linearSlope(
    sorted.map((_, i) => i),
    sorted.map((a) => a.percentage),
  );
  return slope === null ? null : { slope, attempts: sorted.length };
}

/** Consecutive-day learning streak ending today or yesterday. */
export function learningStreak(activityTimestamps, now = Date.now()) {
  const days = new Set(
    activityTimestamps
      .map(toMillis)
      .filter((t) => t !== null)
      .map((t) => new Date(t).toDateString()),
  );
  let streak = 0;
  const cursor = new Date(now);
  if (!days.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
  while (days.has(cursor.toDateString())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

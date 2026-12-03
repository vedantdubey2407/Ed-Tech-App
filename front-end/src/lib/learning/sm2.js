import { DAY_MS } from './time.js';

/**
 * SuperMemo-2 spaced-repetition scheduling (Wozniak, 1990).
 *
 * Every quiz question a learner gets wrong becomes a review card. Each
 * review is graded on SM-2's 0–5 quality scale; the algorithm then
 * updates the card's easiness factor (EF) and the next interval.
 *
 *   EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)),  EF' >= 1.3
 *   q < 3  -> repetitions reset, interval = 1 day
 *   rep 1 -> 1 day, rep 2 -> 6 days, then interval * EF
 */

export const MIN_EASINESS = 1.3;
export const DEFAULT_EASINESS = 2.5;

/** Map an auto-graded multiple-choice outcome onto SM-2 quality. */
export function qualityFromOutcome({ correct, confident = true }) {
  if (!correct) return 1; // wrong answer, recognised once shown
  return confident ? 5 : 3; // 3 = correct but hesitant ("Hard")
}

export function newCard({ id, quizId, questionId, courseId, topic, now = Date.now() }) {
  return {
    id,
    quizId,
    questionId,
    courseId: courseId ?? null,
    topic: topic ?? null,
    easiness: DEFAULT_EASINESS,
    interval: 0,
    repetitions: 0,
    lapses: 0,
    due: now, // a freshly missed question is due immediately
    lastReviewed: null,
  };
}

/**
 * Apply one review to a card. Pure: returns a new card.
 * @param {object} card current card state
 * @param {number} quality integer 0..5
 */
export function reviewCard(card, quality, now = Date.now()) {
  if (!Number.isInteger(quality) || quality < 0 || quality > 5) {
    throw new RangeError(`SM-2 quality must be an integer 0..5, got ${quality}`);
  }
  let { easiness = DEFAULT_EASINESS, interval = 0, repetitions = 0, lapses = 0 } = card;

  if (quality < 3) {
    repetitions = 0;
    interval = 1;
    lapses += 1;
  } else {
    repetitions += 1;
    if (repetitions === 1) interval = 1;
    else if (repetitions === 2) interval = 6;
    else interval = Math.round(interval * easiness);
  }

  easiness = Math.max(
    MIN_EASINESS,
    easiness + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  );

  return {
    ...card,
    easiness: Math.round(easiness * 1000) / 1000,
    interval,
    repetitions,
    lapses,
    lastReviewed: now,
    due: now + interval * DAY_MS,
  };
}

export function isDue(card, now = Date.now()) {
  return (card.due ?? 0) <= now;
}

/** Due cards, most overdue first; ties broken by lowest easiness (hardest). */
export function dueQueue(cards, now = Date.now()) {
  return cards
    .filter((c) => isDue(c, now))
    .sort((a, b) => a.due - b.due || a.easiness - b.easiness);
}

/** A card is considered "retained" once it has survived 3 consecutive reviews. */
export function isMastered(card) {
  return (card.repetitions ?? 0) >= 3;
}

/** Stable card id, so re-missing the same question updates one card. */
export function cardId(quizId, questionId) {
  return `${quizId}__${questionId}`;
}

/**
 * Fold the responses of a finished quiz attempt into the learner's deck:
 * missed questions get a (new or lapsed) card due now; correctly answered
 * questions that already have a card count as a successful review.
 * Returns only the cards that changed.
 */
export function cardsFromAttempt(existingCards, attempt, now = Date.now()) {
  const byId = new Map(existingCards.map((c) => [c.id, c]));
  const changed = [];
  for (const r of attempt.responses ?? []) {
    const id = cardId(attempt.quizId, r.questionId);
    const existing = byId.get(id);
    if (!r.correct) {
      const base =
        existing ??
        newCard({ id, quizId: attempt.quizId, questionId: r.questionId, courseId: attempt.courseId, topic: r.topic, now });
      const updated = existing ? reviewCard(base, 1, now) : base;
      // A lapse during a quiz should be reviewed today, not tomorrow.
      changed.push({ ...updated, due: now });
    } else if (existing) {
      changed.push(reviewCard(existing, 4, now));
    }
  }
  return changed;
}

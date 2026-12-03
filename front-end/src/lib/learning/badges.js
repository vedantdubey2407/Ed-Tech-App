import { toMillis } from './time.js';

/**
 * Achievement badges, computed from real quiz history.
 * Each badge has one plain, checkable criterion.
 */
export const BADGES = {
  'first-quiz': { name: 'First Steps', description: 'Completed your first quiz.' },
  'perfect-score': { name: 'Perfect Score', description: 'Scored 100% on a quiz.' },
  comeback: { name: 'Comeback', description: 'Improved a quiz score by 30+ points on a retake.' },
  'five-quizzes': { name: 'Consistent', description: 'Completed five different quizzes.' },
};

/**
 * Badges newly earned by `attempt`, given the learner's earlier attempts
 * and the ids of badges they already hold.
 */
export function newlyEarnedBadges(previousAttempts, attempt, heldIds = []) {
  const held = new Set(heldIds);
  const earned = [];
  const add = (id, context) => {
    if (!held.has(id)) {
      earned.push({ id, ...BADGES[id], context });
      held.add(id);
    }
  };

  if (previousAttempts.length === 0) add('first-quiz', attempt.quizTitle);
  if (attempt.percentage === 100) add('perfect-score', attempt.quizTitle);

  const sameQuiz = previousAttempts
    .filter((a) => a.quizId === attempt.quizId)
    .sort((a, b) => (toMillis(a.completedAt) ?? 0) - (toMillis(b.completedAt) ?? 0));
  if (sameQuiz.length && attempt.percentage - sameQuiz[0].percentage >= 30) add('comeback', attempt.quizTitle);

  const distinct = new Set([...previousAttempts.map((a) => a.quizId), attempt.quizId]);
  if (distinct.size >= 5) add('five-quizzes', null);

  return earned;
}

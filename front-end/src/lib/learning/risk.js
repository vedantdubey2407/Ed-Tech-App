import { mean } from './stats.js';
import { scoreTrend } from './mastery.js';
import { toMillis, DAY_MS } from './time.js';

/**
 * Transparent, rule-based early-warning flags for instructors.
 *
 * This is deliberately NOT a trained predictor: there is no labelled
 * outcome data to train or validate one on. Every flag is a plain rule the
 * instructor can check, and the reasons are shown next to the score.
 */

export const RISK_RULES = {
  inactiveDaysHigh: 14,
  inactiveDaysMedium: 7,
  lowAverage: 50,
  minAttemptsForAverage: 2,
  decliningSlope: -5, // percentage points per attempt
  lowCompletion: 0.25,
  completionGraceDays: 14,
};

/**
 * @param {object} p
 * @param {object} p.enrollment progress doc: { enrolledAt, lastActivityAt, completedContent }
 * @param {Array}  p.attempts this learner's quiz attempts in the course
 * @param {Array}  p.assignments course assignments ({ id, dueDate })
 * @param {Array}  p.submissions this learner's submissions ({ assignmentId })
 * @param {number} p.totalItems lectures + quizzes + assignments in the course
 */
export function assessLearnerRisk({ enrollment, attempts = [], assignments = [], submissions = [], totalItems = 0, now = Date.now() }) {
  const reasons = [];
  let score = 0;

  const activity = [
    toMillis(enrollment?.lastActivityAt),
    toMillis(enrollment?.enrolledAt),
    ...attempts.map((a) => toMillis(a.completedAt)),
    ...submissions.map((s) => toMillis(s.submittedAt)),
  ].filter((t) => t !== null);
  const last = activity.length ? Math.max(...activity) : null;
  const idleDays = last === null ? Infinity : (now - last) / DAY_MS;

  if (idleDays >= RISK_RULES.inactiveDaysHigh) {
    score += 2;
    reasons.push(last === null ? 'No recorded activity.' : `No activity for ${Math.floor(idleDays)} days.`);
  } else if (idleDays >= RISK_RULES.inactiveDaysMedium) {
    score += 1;
    reasons.push(`No activity for ${Math.floor(idleDays)} days.`);
  }

  // Use each quiz's first attempt: retakes after seeing feedback overstate skill.
  const firstByQuiz = new Map();
  for (const a of attempts) {
    const prev = firstByQuiz.get(a.quizId);
    if (!prev || (toMillis(a.completedAt) ?? 0) < (toMillis(prev.completedAt) ?? 0)) firstByQuiz.set(a.quizId, a);
  }
  const firsts = [...firstByQuiz.values()];
  const avg = firsts.length ? mean(firsts.map((a) => a.percentage)) : null;
  if (firsts.length >= RISK_RULES.minAttemptsForAverage && avg < RISK_RULES.lowAverage) {
    score += 2;
    reasons.push(`First-attempt quiz average is ${Math.round(avg)}% across ${firsts.length} quizzes.`);
  }

  const trend = scoreTrend(attempts);
  if (trend && trend.slope <= RISK_RULES.decliningSlope) {
    score += 1;
    reasons.push(`Quiz scores are falling by about ${Math.abs(Math.round(trend.slope))} points per attempt.`);
  }

  const submitted = new Set(submissions.map((s) => s.assignmentId));
  const missed = assignments.filter((a) => {
    const due = toMillis(a.dueDate);
    return due !== null && due < now && !submitted.has(a.id);
  });
  if (missed.length) {
    score += Math.min(2, missed.length) * 1;
    reasons.push(`${missed.length} assignment${missed.length > 1 ? 's' : ''} past due without a submission.`);
  }

  const enrolledDays = (now - (toMillis(enrollment?.enrolledAt) ?? now)) / DAY_MS;
  const completion = totalItems ? (enrollment?.completedContent?.length ?? 0) / totalItems : null;
  if (completion !== null && enrolledDays >= RISK_RULES.completionGraceDays && completion < RISK_RULES.lowCompletion) {
    score += 1;
    reasons.push(`Only ${Math.round(completion * 100)}% of course items completed after ${Math.floor(enrolledDays)} days.`);
  }

  const level = score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low';
  return { score, level, reasons, quizAverage: avg, completion, lastActivity: last, missedCount: missed.length };
}

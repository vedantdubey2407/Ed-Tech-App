import { dueQueue } from './sm2.js';
import { toMillis, DAY_MS } from './time.js';

/**
 * "What should I do next?" — a ranked, explainable list of next steps.
 *
 * A transparent priority model rather than a black box: each candidate
 * action gets a priority from fixed rules, and carries a `why` string that
 * is shown to the learner. Order of urgency:
 *   1. assignments due within 3 days
 *   2. spaced-repetition reviews that are due
 *   3. weakest topic (confidently below proficiency) → retake its quiz
 *   4. continue the next unfinished lecture in the most recent course
 *   5. assignments due later
 */
export function recommendNextSteps({
  reviewCards = [],
  mastery = [],
  enrollments = [], // [{ courseId, courseTitle, completedContent, lastActivityAt, lectures:[...], quizzes:[...] }]
  assignments = [], // open assignments in enrolled courses
  submissions = [],
  now = Date.now(),
  limit = 4,
}) {
  const recs = [];
  const submitted = new Set(submissions.map((s) => s.assignmentId));

  for (const a of assignments) {
    if (submitted.has(a.id)) continue;
    const due = toMillis(a.dueDate);
    if (due === null || due < now) continue;
    const days = (due - now) / DAY_MS;
    recs.push({
      kind: 'assignment',
      priority: days <= 3 ? 100 - days : 30 - Math.min(days, 20),
      title: `Submit "${a.title}"`,
      why: days < 1 ? 'Due within 24 hours.' : `Due in ${Math.ceil(days)} day${Math.ceil(days) > 1 ? 's' : ''}.`,
      to: `/assignments/${a.id}`,
    });
  }

  const due = dueQueue(reviewCards, now);
  if (due.length) {
    const overdueDays = Math.floor((now - due[0].due) / DAY_MS);
    recs.push({
      kind: 'review',
      priority: 80 + Math.min(due.length, 15),
      title: `Review ${due.length} question${due.length > 1 ? 's' : ''} you missed`,
      why:
        overdueDays >= 1
          ? `Spaced repetition: the oldest card is ${overdueDays} day${overdueDays > 1 ? 's' : ''} overdue; reviewing now protects retention.`
          : 'Spaced repetition: these are scheduled for today, right before you are likely to forget them.',
      to: '/review',
    });
  }

  const weak = mastery.find((m) => m.level.key === 'struggling' || m.level.key === 'developing');
  if (weak) {
    const enr = enrollments.find((e) => weak.courseIds?.includes(e.courseId));
    const quiz = enr?.quizzes?.find((q) => q.questions?.some((qq) => qq.topic === weak.topic)) ?? enr?.quizzes?.[0];
    recs.push({
      kind: 'practice',
      priority: weak.level.key === 'struggling' ? 70 : 50,
      title: `Strengthen "${weak.topic}"`,
      why: `Estimated accuracy ${Math.round(weak.p * 100)}% (90% interval ${Math.round(weak.low * 100)}–${Math.round(weak.high * 100)}%) over ${weak.answered} answers.`,
      to: quiz ? `/quizzes/${quiz.id}` : enr ? `/courses/${enr.courseId}` : '/progress',
    });
  }

  const recent = [...enrollments].sort((a, b) => (toMillis(b.lastActivityAt) ?? 0) - (toMillis(a.lastActivityAt) ?? 0));
  for (const e of recent) {
    const done = new Set(e.completedContent ?? []);
    const next = (e.lectures ?? []).find((l) => !done.has(l.id));
    if (next) {
      recs.push({
        kind: 'lecture',
        priority: 45,
        title: `Continue "${next.title}"`,
        why: `Next unfinished lecture in ${e.courseTitle}, the course you studied most recently.`,
        to: `/courses/${e.courseId}/lectures/${next.id}`,
      });
      break;
    }
  }

  return recs.sort((a, b) => b.priority - a.priority).slice(0, limit);
}

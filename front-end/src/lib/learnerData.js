import { topicMastery, scoreTrend, learningStreak } from './learning/mastery.js';
import { recommendNextSteps } from './learning/recommendations.js';
import { dueQueue, isMastered } from './learning/sm2.js';
import { toMillis } from './learning/time.js';

/** Load and derive everything the learner dashboard and progress pages show. */
export async function loadLearnerOverview(api, user, now = Date.now()) {
  const [enrollments, attempts, cards, submissions] = await Promise.all([
    api.listEnrollmentsForUser(user.uid),
    api.listAttemptsForUser(user.uid),
    api.listReviewCards(user.uid),
    api.listSubmissionsForUser(user.uid),
  ]);

  const courseIds = [...new Set(enrollments.map((e) => e.courseId ?? e.id))];
  const courses = (
    await Promise.all(
      courseIds.map(async (id) => {
        const [course, lectures, quizzes, assignments] = await Promise.all([
          api.getCourse(id),
          api.listLectures(id),
          api.listQuizzes(id),
          api.listAssignments(id),
        ]);
        if (!course) return null;
        const enrollment = enrollments.find((e) => (e.courseId ?? e.id) === id) ?? {};
        const ids = new Set([...lectures, ...quizzes, ...assignments].map((x) => x.id));
        const done = (enrollment.completedContent ?? []).filter((x) => ids.has(x));
        return {
          ...course,
          id,
          lectures,
          quizzes,
          assignments,
          enrollment,
          progress: ids.size ? done.length / ids.size : 0,
          lastActivityAt: enrollment.lastActivityAt,
        };
      }),
    )
  ).filter(Boolean);

  const mastery = topicMastery(attempts, { now });
  const openAssignments = courses.flatMap((c) => c.assignments.map((a) => ({ ...a, courseTitle: c.title })));
  const recs = recommendNextSteps({
    reviewCards: cards,
    mastery,
    enrollments: courses.map((c) => ({
      courseId: c.id,
      courseTitle: c.title,
      completedContent: c.enrollment.completedContent ?? [],
      lastActivityAt: c.lastActivityAt,
      lectures: c.lectures,
      quizzes: c.quizzes,
    })),
    assignments: openAssignments,
    submissions,
    now,
  });

  const activity = [
    ...attempts.map((a) => a.completedAt),
    ...submissions.map((s) => s.submittedAt),
    ...cards.map((c) => c.lastReviewed),
    ...enrollments.map((e) => e.lastActivityAt),
  ];

  const upcoming = openAssignments
    .filter((a) => !submissions.some((s) => s.assignmentId === a.id))
    .filter((a) => (toMillis(a.dueDate) ?? 0) >= now)
    .sort((a, b) => toMillis(a.dueDate) - toMillis(b.dueDate));

  return {
    courses: courses.sort((a, b) => (toMillis(b.lastActivityAt) ?? 0) - (toMillis(a.lastActivityAt) ?? 0)),
    attempts,
    cards,
    dueCards: dueQueue(cards, now),
    retainedCards: cards.filter(isMastered).length,
    submissions,
    mastery,
    trend: scoreTrend(attempts),
    streak: learningStreak(activity, now),
    recs,
    upcoming,
  };
}

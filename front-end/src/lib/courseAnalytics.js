import { assessLearnerRisk } from './learning/risk.js';
import { analyzeQuiz } from './learning/itemAnalysis.js';
import { mean } from './learning/stats.js';
import { toMillis } from './learning/time.js';

/** Everything an instructor needs about one course, derived from raw records. */
export async function loadCourseAnalytics(api, courseId, now = Date.now()) {
  const [course, lectures, quizzes, assignments, enrollments, attempts, submissions] = await Promise.all([
    api.getCourse(courseId),
    api.listLectures(courseId),
    api.listQuizzes(courseId),
    api.listAssignments(courseId),
    api.listEnrollmentsForCourse(courseId),
    api.listAttemptsForCourse(courseId),
    api.listSubmissionsForCourse(courseId),
  ]);
  if (!course) return { course: null };

  const itemIds = new Set([...lectures, ...quizzes, ...assignments].map((x) => x.id));
  const totalItems = itemIds.size;

  const learners = enrollments
    .map((e) => {
      const uid = e.userId;
      const mine = attempts.filter((a) => a.userId === uid);
      const subs = submissions.filter((s) => s.userId === uid);
      const enrollment = { ...e, completedContent: (e.completedContent ?? []).filter((x) => itemIds.has(x)) };
      const risk = assessLearnerRisk({ enrollment, attempts: mine, assignments, submissions: subs, totalItems, now });
      return {
        uid,
        name: e.userName || e.userEmail?.split('@')[0] || uid,
        email: e.userEmail,
        attempts: mine.length,
        submissions: subs.length,
        ...risk,
      };
    })
    .sort((a, b) => b.score - a.score || (a.quizAverage ?? 101) - (b.quizAverage ?? 101));

  const quizReports = quizzes.map((quiz) => {
    const report = analyzeQuiz(
      quiz,
      attempts.filter((a) => a.quizId === quiz.id),
    );
    const flagged = report.items.filter((i) => i.flags.some((f) => f.severity !== 'info'));
    return { quiz, report, flagged };
  });

  const assignmentStats = assignments.map((a) => {
    const subs = submissions.filter((s) => s.assignmentId === a.id);
    // Latest submission per learner.
    const latest = new Map();
    for (const s of subs) {
      const prev = latest.get(s.userId);
      if (!prev || (toMillis(s.submittedAt) ?? 0) > (toMillis(prev.submittedAt) ?? 0)) latest.set(s.userId, s);
    }
    const final = [...latest.values()];
    const graded = final.filter((s) => s.score !== null && s.score !== undefined);
    return {
      assignment: a,
      submitted: final.length,
      ungraded: final.length - graded.length,
      late: final.filter((s) => s.late).length,
      meanScore: graded.length ? mean(graded.map((s) => s.score / (s.maxPoints || a.maxPoints || 1))) : null,
    };
  });

  return {
    course: { ...course, id: courseId },
    lectures,
    quizzes,
    assignments,
    enrollments,
    attempts,
    submissions,
    learners,
    quizReports,
    assignmentStats,
    totalItems,
    avgCompletion: learners.length ? mean(learners.map((l) => l.completion ?? 0)) : null,
  };
}

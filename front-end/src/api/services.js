// Domain services: every read/write the UI performs goes through here.
// Works against any backend implementing the document-store interface
// (Firebase in production, the in-browser store in demo mode and tests).
import { normalizeQuiz, cleanQuizDraft, validateQuizDraft } from '../lib/learning/quiz.js';
import { cardsFromAttempt, reviewCard } from '../lib/learning/sm2.js';
import { newlyEarnedBadges } from '../lib/learning/badges.js';
import { toMillis } from '../lib/learning/time.js';
import { LIMITS } from './config.js';

export const P = {
  courses: ['public', 'data', 'courses'],
  course: (id) => ['public', 'data', 'courses', id],
  lectures: ['public', 'data', 'lectures'],
  lecture: (id) => ['public', 'data', 'lectures', id],
  quizzes: ['public', 'data', 'quizzes'],
  quiz: (id) => ['public', 'data', 'quizzes', id],
  assignments: ['public', 'data', 'assignments'],
  assignment: (id) => ['public', 'data', 'assignments', id],
  reviews: (courseId) => ['public', 'data', 'courses', courseId, 'reviews'],
  posts: (courseId) => ['public', 'data', 'courses', courseId, 'posts'],
  user: (uid) => ['users', uid],
  attempts: (uid) => ['users', uid, 'quizResults'],
  submissions: (uid) => ['users', uid, 'submissions'],
  submission: (uid, id) => ['users', uid, 'submissions', id],
  progress: (uid, courseId) => ['users', uid, 'progress', courseId],
  progressCol: (uid) => ['users', uid, 'progress'],
  cards: (uid) => ['users', uid, 'reviewCards'],
  card: (uid, id) => ['users', uid, 'reviewCards', id],
};

const byOrder = (a, b) =>
  (a.order ?? Infinity) - (b.order ?? Infinity) || (toMillis(a.createdAt) ?? 0) - (toMillis(b.createdAt) ?? 0);
const byNewest = (field) => (a, b) => (toMillis(b[field]) ?? 0) - (toMillis(a[field]) ?? 0);
const nameOf = (user) => user.displayName || user.email?.split('@')[0] || 'Learner';
const safeFileName = (name) => name.replace(/[^\w.-]+/g, '_').slice(-120);

export class ValidationError extends Error {
  constructor(messages) {
    super(Array.isArray(messages) ? messages.join(' ') : messages);
    this.messages = Array.isArray(messages) ? messages : [messages];
  }
}

function requireText(value, label, max = 5000) {
  const v = (value ?? '').trim();
  if (!v) throw new ValidationError(`${label} is required.`);
  if (v.length > max) throw new ValidationError(`${label} must be at most ${max} characters.`);
  return v;
}

export function createServices(b) {
  const api = {
    backend: b,

    // ---------- auth & profile ----------
    onAuthChange: (cb) => b.onAuthChange(cb),
    watchProfile: (uid, cb, onError) => b.watchDoc(P.user(uid), cb, onError),
    async signUp({ email, password, displayName, role }) {
      if (!['student', 'instructor'].includes(role)) throw new ValidationError('Choose a valid role.');
      const name = requireText(displayName, 'Name', 80);
      const user = await b.signUp({ email: email.trim(), password, displayName: name });
      await b.setDoc(P.user(user.uid), {
        uid: user.uid,
        email: user.email,
        displayName: name,
        role,
        badges: [],
        createdAt: b.serverTime(),
      });
      return user;
    },
    signIn: ({ email, password }) => b.signIn({ email: email.trim(), password }),
    signOut: () => b.signOut(),
    resetPassword: (email) => b.resetPassword(email.trim()),

    // ---------- courses ----------
    listCourses: async () => (await b.query({ path: P.courses })).sort((a, b2) => a.title.localeCompare(b2.title)),
    getCourse: (id) => b.getDoc(P.course(id)),
    listCoursesByInstructor: (uid) => b.query({ path: P.courses, where: [['instructorId', '==', uid]] }),
    async createCourse({ title, description, category, level }, user) {
      return b.addDoc(P.courses, {
        title: requireText(title, 'Title', 120),
        description: requireText(description, 'Description', 2000),
        category: (category ?? '').trim() || 'General',
        level: ['Beginner', 'Intermediate', 'Advanced'].includes(level) ? level : 'Beginner',
        instructorId: user.uid,
        instructorName: nameOf(user),
        createdAt: b.serverTime(),
      });
    },

    // ---------- lectures ----------
    listLectures: async (courseId) => (await b.query({ path: P.lectures, where: [['courseId', '==', courseId]] })).sort(byOrder),
    getLecture: (id) => b.getDoc(P.lecture(id)),
    async addLecture({ courseId, title, description, file, videoURL }, user, onProgress) {
      const cleanTitle = requireText(title, 'Lecture title', 160);
      let url = (videoURL ?? '').trim();
      if (file) {
        if (!file.type.startsWith('video/')) throw new ValidationError('The lecture file must be a video.');
        if (file.size > LIMITS.videoBytes) throw new ValidationError(`Videos must be ${LIMITS.videoBytes / 1024 / 1024} MB or smaller.`);
        url = await b.upload(`courses/${user.uid}/videos/${Date.now()}_${safeFileName(file.name)}`, file, onProgress);
      } else if (!/^https:\/\//i.test(url)) {
        throw new ValidationError('Upload a video file or paste an https:// video link.');
      }
      const existing = await api.listLectures(courseId);
      return b.addDoc(P.lectures, {
        courseId,
        title: cleanTitle,
        description: (description ?? '').trim(),
        videoURL: url,
        order: existing.length + 1,
        instructorId: user.uid,
        createdAt: b.serverTime(),
      });
    },

    // ---------- quizzes ----------
    listQuizzes: async (courseId) =>
      (await b.query({ path: P.quizzes, where: [['courseId', '==', courseId]] })).map(normalizeQuiz),
    async getQuiz(id) {
      const q = await b.getDoc(P.quiz(id));
      return q ? normalizeQuiz(q) : null;
    },
    async createQuiz(draft, user) {
      const { valid, errors } = validateQuizDraft(draft);
      if (!valid) throw new ValidationError(errors);
      return b.addDoc(P.quizzes, { ...cleanQuizDraft(draft), instructorId: user.uid, createdAt: b.serverTime() });
    },
    async updateQuiz(id, draft) {
      const { valid, errors } = validateQuizDraft(draft);
      if (!valid) throw new ValidationError(errors);
      const { title, description, questions } = cleanQuizDraft(draft);
      await b.updateDoc(P.quiz(id), { title, description, questions, updatedAt: b.serverTime() });
    },
    deleteQuiz: (id) => b.deleteDoc(P.quiz(id)),

    // ---------- assignments ----------
    listAssignments: async (courseId) =>
      (await b.query({ path: P.assignments, where: [['courseId', '==', courseId]] })).sort(
        (a, b2) => (toMillis(a.dueDate) ?? Infinity) - (toMillis(b2.dueDate) ?? Infinity),
      ),
    getAssignment: (id) => b.getDoc(P.assignment(id)),
    listAssignmentsByInstructor: (uid) => b.query({ path: P.assignments, where: [['instructorId', '==', uid]] }),
    async createAssignment({ courseId, title, description, dueDate, maxPoints }, user) {
      if (!courseId) throw new ValidationError('Choose a course.');
      const points = Number(maxPoints);
      if (!Number.isInteger(points) || points < 1 || points > 1000) throw new ValidationError('Points must be a whole number from 1 to 1000.');
      const due = toMillis(dueDate);
      if (due === null) throw new ValidationError('Set a due date.');
      return b.addDoc(P.assignments, {
        courseId,
        title: requireText(title, 'Title', 160),
        description: requireText(description, 'Instructions', 5000),
        dueDate: due,
        maxPoints: points,
        instructorId: user.uid,
        createdAt: b.serverTime(),
      });
    },

    // ---------- submissions & grading ----------
    async submitAssignment(assignment, file, user, onProgress) {
      if (!file) throw new ValidationError('Choose a file to submit.');
      if (file.size > LIMITS.submissionBytes) throw new ValidationError('Files must be 25 MB or smaller.');
      const url = await b.upload(
        `submissions/${assignment.id}/${user.uid}/${Date.now()}_${safeFileName(file.name)}`,
        file,
        onProgress,
      );
      const submittedAt = Date.now();
      const id = await b.addDoc(P.submissions(user.uid), {
        assignmentId: assignment.id,
        assignmentTitle: assignment.title,
        courseId: assignment.courseId,
        userId: user.uid,
        studentEmail: user.email,
        studentName: nameOf(user),
        fileURL: url,
        fileName: file.name,
        fileSize: file.size,
        late: toMillis(assignment.dueDate) !== null && submittedAt > toMillis(assignment.dueDate),
        maxPoints: assignment.maxPoints ?? null,
        score: null,
        feedback: '',
        submittedAt: b.serverTime(),
      });
      await api.touchActivity(user, assignment.courseId);
      return id;
    },
    listSubmissionsForAssignment: async (assignmentId) =>
      (await b.query({ group: 'submissions', where: [['assignmentId', '==', assignmentId]] })).sort(byNewest('submittedAt')),
    listSubmissionsForCourse: (courseId) => b.query({ group: 'submissions', where: [['courseId', '==', courseId]] }),
    listSubmissionsForUser: async (uid) => (await b.query({ path: P.submissions(uid) })).sort(byNewest('submittedAt')),
    async gradeSubmission({ studentId, submissionId, score, maxPoints, feedback }, grader) {
      const s = Number(score);
      if (!Number.isFinite(s) || s < 0 || (maxPoints && s > maxPoints)) {
        throw new ValidationError(`Score must be between 0 and ${maxPoints ?? 'the maximum'}.`);
      }
      await b.updateDoc(P.submission(studentId, submissionId), {
        score: Math.round(s * 100) / 100,
        feedback: (feedback ?? '').trim().slice(0, 5000),
        gradedAt: b.serverTime(),
        gradedBy: grader.uid,
      });
    },

    // ---------- quiz attempts, badges, spaced repetition ----------
    listAttemptsForUser: async (uid) => (await b.query({ path: P.attempts(uid) })).sort(byNewest('completedAt')),
    listAttemptsForQuiz: (quizId) => b.query({ group: 'quizResults', where: [['quizId', '==', quizId]] }),
    listAttemptsForCourse: (courseId) => b.query({ group: 'quizResults', where: [['courseId', '==', courseId]] }),

    /**
     * Persist a finished attempt and derive everything that follows from it:
     * review cards for missed questions, badges, course activity.
     * @returns {{ attemptId, badges: Array, newCards: number }}
     */
    async saveQuizAttempt(user, quiz, result, durationSec, profile) {
      const now = Date.now();
      const attempt = {
        userId: user.uid,
        userEmail: user.email,
        userName: nameOf(user),
        quizId: quiz.id,
        quizTitle: quiz.title,
        courseId: quiz.courseId,
        score: result.score,
        totalQuestions: result.totalQuestions,
        percentage: result.percentage,
        responses: result.responses,
        durationSec: Math.round(durationSec),
      };
      const [previous, cards] = await Promise.all([api.listAttemptsForUser(user.uid), api.listReviewCards(user.uid)]);
      const attemptId = await b.addDoc(P.attempts(user.uid), { ...attempt, completedAt: b.serverTime() });

      const changed = cardsFromAttempt(cards, { ...attempt, completedAt: now }, now);
      if (changed.length) await b.setMany(changed.map(({ _path, ...c }) => ({ path: P.card(user.uid, c.id), data: c })));

      const earned = newlyEarnedBadges(previous, attempt, (profile?.badges ?? []).map((x) => x.id).filter(Boolean));
      for (const badge of earned) {
        await b.setDoc(P.user(user.uid), { badges: b.arrayAdd({ ...badge, awardedAt: now }) }, { merge: true });
      }
      await api.touchActivity(user, quiz.courseId);
      return { attemptId, badges: earned, newCards: changed.filter((c) => c.repetitions === 0).length };
    },

    listReviewCards: (uid) => b.query({ path: P.cards(uid) }),
    async recordReview(uid, card, quality) {
      const updated = reviewCard(card, quality, Date.now());
      const { id: _id, _path, ...data } = updated;
      await b.setDoc(P.card(uid, card.id), data);
      return updated;
    },

    // ---------- enrolment & progress ----------
    async enroll(user, course) {
      await b.setDoc(
        P.progress(user.uid, course.id),
        {
          userId: user.uid,
          userEmail: user.email,
          userName: nameOf(user),
          courseId: course.id,
          courseTitle: course.title,
          enrolledAt: b.serverTime(),
          lastActivityAt: b.serverTime(),
        },
        { merge: true },
      );
    },
    watchEnrollment: (uid, courseId, cb) => b.watchDoc(P.progress(uid, courseId), cb),
    listEnrollmentsForUser: (uid) => b.query({ path: P.progressCol(uid) }),
    listEnrollmentsForCourse: (courseId) => b.query({ group: 'progress', where: [['courseId', '==', courseId]] }),
    async touchActivity(user, courseId) {
      if (!courseId) return;
      await b.setDoc(P.progress(user.uid, courseId), { courseId, userId: user.uid, lastActivityAt: b.serverTime() }, { merge: true });
    },
    async setItemComplete(user, courseId, itemId, done) {
      await b.setDoc(
        P.progress(user.uid, courseId),
        {
          courseId,
          userId: user.uid,
          completedContent: done ? b.arrayAdd(itemId) : b.arrayRemove(itemId),
          lastActivityAt: b.serverTime(),
        },
        { merge: true },
      );
    },
    /** Save playback position; auto-completes a lecture at 90% watched. */
    async saveLectureProgress(user, courseId, lectureId, { position, duration }) {
      const data = {
        courseId,
        userId: user.uid,
        lastActivityAt: b.serverTime(),
        [`lectureProgress.${lectureId}`]: { position: Math.round(position), duration: Math.round(duration || 0), updatedAt: Date.now() },
      };
      // Dotted keys are field paths in Firestore's updateDoc, not in setDoc.
      try {
        await b.updateDoc(P.progress(user.uid, courseId), data);
      } catch {
        const { [`lectureProgress.${lectureId}`]: lp, ...rest } = data;
        await b.setDoc(P.progress(user.uid, courseId), { ...rest, lectureProgress: { [lectureId]: lp } }, { merge: true });
      }
      if (duration > 0 && position / duration >= 0.9) await api.setItemComplete(user, courseId, lectureId, true);
    },

    // ---------- reviews & discussion ----------
    listReviews: async (courseId) => (await b.query({ path: P.reviews(courseId) })).sort(byNewest('createdAt')),
    async addReview(courseId, { rating, text }, user) {
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new ValidationError('Choose a rating from 1 to 5 stars.');
      return b.addDoc(P.reviews(courseId), {
        userId: user.uid,
        userEmail: user.email,
        userName: nameOf(user),
        rating,
        text: requireText(text, 'Review', LIMITS.reviewChars),
        createdAt: b.serverTime(),
      });
    },
    watchPosts: (courseId, cb, onError) => b.watchQuery({ path: P.posts(courseId), orderBy: ['createdAt', 'desc'] }, cb, onError),
    async addPost(course, { text, parentId = null }, user) {
      return b.addDoc(P.posts(course.id), {
        courseId: course.id,
        instructorId: course.instructorId ?? null,
        userId: user.uid,
        userEmail: user.email,
        userName: nameOf(user),
        isInstructor: course.instructorId === user.uid,
        parentId,
        text: requireText(text, 'Message', LIMITS.postChars),
        createdAt: b.serverTime(),
      });
    },
    listPostsForInstructor: async (uid) =>
      (await b.query({ group: 'posts', where: [['instructorId', '==', uid]] }))
        // Older posts have no courseId field; recover it from the document path.
        .map((p) => ({ ...p, courseId: p.courseId ?? p._path?.split('/').slice(-3)[0] }))
        .sort(byNewest('createdAt')),
  };
  return api;
}

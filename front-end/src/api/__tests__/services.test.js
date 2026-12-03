import { describe, it, expect, beforeEach } from 'vitest';
import { createDemoBackend } from '../backends/demo.js';
import { createServices, ValidationError } from '../services.js';
import { buildDemoSeed, DEMO_STUDENT, DEMO_INSTRUCTOR } from '../backends/demoSeed.js';
import { analyzeQuiz } from '../../lib/learning/itemAnalysis.js';
import { scoreQuiz } from '../../lib/learning/quiz.js';

const emptySeed = () => ({ docs: {}, users: [] });
const fakeFile = (name, type, size) => ({ name, type, size });

describe('services (against the in-browser store)', () => {
  let api;
  beforeEach(() => {
    api = createServices(createDemoBackend({ persist: false, seed: emptySeed }));
  });

  async function signUp(role = 'student', email = `${role}@test.dev`) {
    const user = await api.signUp({ email, password: 'secret1', displayName: role === 'student' ? 'Stu' : 'Prof', role });
    return { ...user, displayName: role === 'student' ? 'Stu' : 'Prof' };
  }

  it('creates a profile with the chosen role on sign-up and rejects bad input', async () => {
    const u = await signUp('instructor');
    const profile = await api.backend.getDoc(['users', u.uid]);
    expect(profile).toMatchObject({ role: 'instructor', displayName: 'Prof', badges: [] });
    await expect(api.signUp({ email: 'x@y.z', password: 'secret1', displayName: 'X', role: 'admin' })).rejects.toThrow(ValidationError);
    await expect(api.signUp({ email: 'instructor@test.dev', password: 'secret1', displayName: 'Y', role: 'student' })).rejects.toMatchObject({
      code: 'auth/email-already-in-use',
    });
  });

  it('marks items complete and un-complete (regression: arrayRemove was not imported)', async () => {
    const u = await signUp();
    await api.setItemComplete(u, 'c1', 'l1', true);
    await api.setItemComplete(u, 'c1', 'l2', true);
    await api.setItemComplete(u, 'c1', 'l1', false);
    const p = await api.backend.getDoc(['users', u.uid, 'progress', 'c1']);
    expect(p.completedContent).toEqual(['l2']);
  });

  it('auto-completes a lecture once 90% has been watched', async () => {
    const u = await signUp();
    await api.saveLectureProgress(u, 'c1', 'l1', { position: 50, duration: 100 });
    let p = await api.backend.getDoc(['users', u.uid, 'progress', 'c1']);
    expect(p.lectureProgress.l1.position).toBe(50);
    expect(p.completedContent ?? []).not.toContain('l1');
    await api.saveLectureProgress(u, 'c1', 'l1', { position: 92, duration: 100 });
    p = await api.backend.getDoc(['users', u.uid, 'progress', 'c1']);
    expect(p.lectureProgress.l1.position).toBe(92);
    expect(p.completedContent).toContain('l1');
  });

  it('runs the full quiz loop: create → attempt → review cards → badges → instructor analytics', async () => {
    const prof = await signUp('instructor', 'prof@test.dev');
    const courseId = await api.createCourse({ title: 'Stats', description: 'Intro', category: 'Maths', level: 'Beginner' }, prof);
    await expect(api.createQuiz({ title: '', courseId, questions: [] }, prof)).rejects.toThrow(ValidationError);
    const quizId = await api.createQuiz(
      {
        title: 'Means',
        courseId,
        questions: [
          { question: 'Mean of 2, 4?', options: ['3', '4'], answer: '3', topic: 'Mean' },
          { question: 'Median of 1, 2, 9?', options: ['2', '4'], answer: '2', topic: 'Median' },
        ],
      },
      prof,
    );

    await api.signOut();
    const stu = await signUp('student', 'stu@test.dev');
    const profile = await api.backend.getDoc(['users', stu.uid]);
    const quiz = await api.getQuiz(quizId);
    const result = scoreQuiz(quiz, { q1: '3', q2: '4' });
    const saved = await api.saveQuizAttempt(stu, quiz, result, 42, profile);
    expect(saved.newCards).toBe(1);
    expect(saved.badges.map((b) => b.id)).toEqual(['first-quiz']);

    const cards = await api.listReviewCards(stu.uid);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ questionId: 'q2', courseId, topic: 'Median' });

    const reviewed = await api.recordReview(stu.uid, cards[0], 5);
    expect(reviewed.repetitions).toBe(1);
    expect((await api.listReviewCards(stu.uid))[0].repetitions).toBe(1);

    const updatedProfile = await api.backend.getDoc(['users', stu.uid]);
    expect(updatedProfile.badges.map((b) => b.id)).toContain('first-quiz');

    // Instructor-side collection-group queries see the attempt.
    const byQuiz = await api.listAttemptsForQuiz(quizId);
    const byCourse = await api.listAttemptsForCourse(courseId);
    expect(byQuiz).toHaveLength(1);
    expect(byCourse[0]).toMatchObject({ percentage: 50, userId: stu.uid });
    const enrollments = await api.listEnrollmentsForCourse(courseId);
    expect(enrollments.map((e) => e.userId)).toEqual([stu.uid]);
  });

  it('validates assignments, submissions and grades', async () => {
    const prof = await signUp('instructor', 'p2@test.dev');
    await expect(
      api.createAssignment({ courseId: 'c', title: 'A', description: 'd', dueDate: Date.now(), maxPoints: 0 }, prof),
    ).rejects.toThrow(/Points/);
    const id = await api.createAssignment({ courseId: 'c', title: 'A', description: 'd', dueDate: Date.now() - 1000, maxPoints: 10 }, prof);
    const assignment = await api.getAssignment(id);

    const stu = await signUp('student', 's2@test.dev');
    await expect(api.submitAssignment(assignment, fakeFile('big.pdf', 'application/pdf', 26 * 1024 * 1024), stu)).rejects.toThrow(/25 MB/);
    await api.submitAssignment(assignment, fakeFile('ok.pdf', 'application/pdf', 1000), stu);
    const [sub] = await api.listSubmissionsForAssignment(id);
    expect(sub).toMatchObject({ late: true, score: null, maxPoints: 10, fileName: 'ok.pdf' });

    await expect(api.gradeSubmission({ studentId: stu.uid, submissionId: sub.id, score: 11, maxPoints: 10 }, prof)).rejects.toThrow(
      ValidationError,
    );
    await api.gradeSubmission({ studentId: stu.uid, submissionId: sub.id, score: 8.5, maxPoints: 10, feedback: ' Good ' }, prof);
    const [graded] = await api.listSubmissionsForUser(stu.uid);
    expect(graded).toMatchObject({ score: 8.5, feedback: 'Good', gradedBy: prof.uid });
  });

  it('rejects lectures without a video and non-video files', async () => {
    const prof = await signUp('instructor', 'p3@test.dev');
    await expect(api.addLecture({ courseId: 'c', title: 'L', videoURL: 'http://insecure' }, prof)).rejects.toThrow(/https/);
    await expect(api.addLecture({ courseId: 'c', title: 'L', file: fakeFile('a.pdf', 'application/pdf', 5) }, prof)).rejects.toThrow(/video/);
    await api.addLecture({ courseId: 'c', title: 'L1', videoURL: 'https://example.com/a.mp4' }, prof);
    await api.addLecture({ courseId: 'c', title: 'L2', videoURL: 'https://example.com/b.mp4' }, prof);
    expect((await api.listLectures('c')).map((l) => [l.title, l.order])).toEqual([
      ['L1', 1],
      ['L2', 2],
    ]);
  });

  it('threads discussion replies and flags instructor posts', async () => {
    const prof = await signUp('instructor', 'p4@test.dev');
    const course = { id: 'c', instructorId: prof.uid };
    const qid = await api.addPost(course, { text: 'Hello?' }, { ...prof, uid: 'someone', email: 's@x' });
    await api.addPost(course, { text: 'Hi!', parentId: qid }, prof);
    const posts = await new Promise((resolve) => {
      const unsub = api.watchPosts('c', (p) => {
        if (p.length === 2) {
          unsub();
          resolve(p);
        }
      });
    });
    expect(posts.find((p) => p.parentId === qid).isInstructor).toBe(true);
    expect((await api.listPostsForInstructor(prof.uid)).length).toBe(2);
  });
});

describe('demo dataset', () => {
  const api = createServices(createDemoBackend({ persist: false }));

  it('logs in with the demo accounts', async () => {
    const u = await api.signIn({ email: DEMO_STUDENT.email, password: DEMO_STUDENT.password });
    expect(u.uid).toBe(DEMO_STUDENT.uid);
    await api.signOut();
    await expect(api.signIn({ email: DEMO_INSTRUCTOR.email, password: 'wrong' })).rejects.toMatchObject({ code: 'auth/invalid-credential' });
  });

  it('has enough synthetic first attempts for reliable item analysis, and the analysis catches the ambiguous item', async () => {
    const quiz = await api.getQuiz('science-biology');
    const attempts = await api.listAttemptsForQuiz('science-biology');
    const report = analyzeQuiz(quiz, attempts);
    expect(report.reliable).toBe(true);
    const ambiguous = report.items.find((i) => i.questionId === 'q3');
    const cellWall = ambiguous.distractors.find((d) => d.option === 'Cell wall');
    expect(cellWall.share).toBeGreaterThan(0.2);
    expect(ambiguous.discrimination).toBeLessThan(0.2);
    expect(ambiguous.flags.length).toBeGreaterThan(0);
  });

  it('is deterministic', () => {
    const a = buildDemoSeed(1_700_000_000_000);
    const b = buildDemoSeed(1_700_000_000_000);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

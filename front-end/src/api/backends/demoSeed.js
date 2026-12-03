// Sample dataset for demo mode.
//
// Course content (lectures, quiz questions, explanations) is real and
// accurate. The learners and their activity are SYNTHETIC: generated with a
// two-parameter logistic item-response model so that the analytics have
// realistic data to work on. The UI labels demo mode clearly.
import { cardsFromAttempt, reviewCard } from '../../lib/learning/sm2.js';
import { DAY_MS } from '../../lib/learning/time.js';

export const DEMO_SEED_VERSION = 4;

export const DEMO_INSTRUCTOR = { uid: 'demo-instructor', email: 'instructor@demo.eduverse.app', password: 'demo-teach', displayName: 'Dr. Asha Rao' };
export const DEMO_STUDENT = { uid: 'demo-student', email: 'student@demo.eduverse.app', password: 'demo-learn', displayName: 'Riya Menon' };

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COURSES = [
  {
    id: 'math',
    title: 'Algebra Foundations',
    description: 'Linear equations, expressions and quadratics: the algebra every later maths course assumes you know.',
    category: 'Mathematics',
    level: 'Beginner',
    lectures: ['Solving linear equations', 'Expressions and factoring', 'Quadratic equations'],
  },
  {
    id: 'science',
    title: 'Cell Biology Essentials',
    description: 'What cells are made of, how plant and animal cells differ, and how substances cross the cell membrane.',
    category: 'Science',
    level: 'Beginner',
    lectures: ['Inside the cell: organelles', 'Plant vs animal cells', 'Membrane transport'],
  },
  {
    id: 'history',
    title: 'World War II: Causes to Aftermath',
    description: 'From the Treaty of Versailles to the Yalta Conference: the causes, turning points and consequences of the war.',
    category: 'History',
    level: 'Intermediate',
    lectures: ['The road to war (1919–1939)', 'Turning points, 1941–1943', 'Endgame and the postwar order'],
  },
  {
    id: 'ml-intro',
    title: 'Introduction to Machine Learning',
    description: 'Supervised and unsupervised learning, model evaluation and gradient descent, explained from first principles.',
    category: 'Computer Science',
    level: 'Intermediate',
    lectures: ['What is machine learning?', 'Training, validation and testing', 'Gradient descent intuition'],
  },
];

// b = difficulty on the logit scale (higher is harder).
// misconception: a wrong option that attracts learners more than the others.
// ambiguous: models a flawed item that stronger learners answer "wrongly".
const QUIZZES = [
  {
    id: 'math-algebra',
    courseId: 'math',
    title: 'Algebra Basics Quiz',
    questions: [
      { id: 'q1', topic: 'Linear equations', b: -1.2, question: "What is x in 2x + 3 = 11?", options: ['3', '4', '5', '7'], answer: '4', explanation: 'Subtract 3 from both sides (2x = 8), then divide by 2.' },
      { id: 'q2', topic: 'Expressions', b: -0.4, question: 'Simplify 3(x + 2) − 2x.', options: ['x + 6', '5x + 6', 'x + 2', 'x − 6'], answer: 'x + 6', misconception: 'x + 2', explanation: 'Distribute first: 3x + 6 − 2x = x + 6. Forgetting to multiply the 2 by 3 gives x + 2.' },
      { id: 'q3', topic: 'Linear equations', b: 0.1, question: 'Solve 5x − 7 = 3x + 9.', options: ['1', '8', '−8', '16'], answer: '8', explanation: 'Collect x terms: 2x = 16, so x = 8.' },
      { id: 'q4', topic: 'Expressions', b: 0.6, question: 'Factor x² − 9.', options: ['(x − 3)(x + 3)', '(x − 3)²', '(x − 9)(x + 1)', 'x(x − 9)'], answer: '(x − 3)(x + 3)', misconception: '(x − 3)²', explanation: 'A difference of squares: a² − b² = (a − b)(a + b) with a = x, b = 3.' },
      { id: 'q5', topic: 'Quadratics', b: 0.9, question: 'What are the roots of x² − 5x + 6 = 0?', options: ['2 and 3', '−2 and −3', '1 and 6', '−1 and 6'], answer: '2 and 3', misconception: '−2 and −3', explanation: 'Find two numbers that multiply to 6 and add to −5: −2 and −3, so (x − 2)(x − 3) = 0 and the roots are 2 and 3.' },
      { id: 'q6', topic: 'Graphs and slope', b: 0.3, question: 'What is the slope of the line through (1, 2) and (3, 8)?', options: ['2', '3', '6', '1/3'], answer: '3', explanation: 'Slope = rise / run = (8 − 2) / (3 − 1) = 3.' },
    ],
  },
  {
    id: 'math-quadratics',
    courseId: 'math',
    title: 'Quadratics Check',
    questions: [
      { id: 'q1', topic: 'Quadratics', b: 0.8, question: 'What is the discriminant of x² + 4x + 5?', options: ['−4', '4', '36', '−36'], answer: '−4', explanation: 'b² − 4ac = 16 − 20 = −4, so there are no real roots.' },
      { id: 'q2', topic: 'Quadratics', b: 0.5, question: 'What is the vertex of y = (x − 2)² + 1?', options: ['(2, 1)', '(−2, 1)', '(2, −1)', '(1, 2)'], answer: '(2, 1)', misconception: '(−2, 1)', explanation: 'Vertex form y = (x − h)² + k has vertex (h, k) = (2, 1). The sign inside the bracket is flipped.' },
      { id: 'q3', topic: 'Quadratics', b: 0.2, question: 'If the discriminant is 0, the quadratic has…', options: ['exactly one real (repeated) root', 'two distinct real roots', 'no real roots', 'infinitely many roots'], answer: 'exactly one real (repeated) root', explanation: 'With b² − 4ac = 0 the ± term vanishes, leaving a single repeated root.' },
      { id: 'q4', topic: 'Expressions', b: -0.3, question: 'Expand (x + 3)².', options: ['x² + 6x + 9', 'x² + 9', 'x² + 3x + 9', '2x + 6'], answer: 'x² + 6x + 9', misconception: 'x² + 9', explanation: '(x + 3)(x + 3) = x² + 3x + 3x + 9. Squaring each term separately misses the 6x.' },
    ],
  },
  {
    id: 'science-biology',
    courseId: 'science',
    title: 'Cell Biology Quiz',
    questions: [
      { id: 'q1', topic: 'Organelles', b: -1.5, question: 'Which organelle releases most of the cell’s usable energy through respiration?', options: ['Nucleus', 'Ribosome', 'Mitochondrion', 'Cell membrane'], answer: 'Mitochondrion', explanation: 'Aerobic respiration, which produces most of the cell’s ATP, happens in the mitochondria.' },
      { id: 'q2', topic: 'Organelles', b: -0.2, question: 'Where are proteins synthesised?', options: ['Ribosomes', 'Lysosomes', 'Vacuole', 'Golgi apparatus'], answer: 'Ribosomes', misconception: 'Golgi apparatus', explanation: 'Ribosomes translate mRNA into protein; the Golgi apparatus modifies and packages proteins afterwards.' },
      { id: 'q3', topic: 'Cell types', b: -0.5, ambiguous: 'Cell wall', question: 'Which structure is found in plant cells but not in animal cells?', options: ['Chloroplast', 'Cell wall', 'Mitochondrion', 'Ribosome'], answer: 'Chloroplast', explanation: 'Chloroplasts carry out photosynthesis in plant cells. (Instructor note: cell walls are also plant-only, so this item has two defensible answers.)' },
      { id: 'q4', topic: 'Cell types', b: 0.4, question: 'What do prokaryotic cells lack?', options: ['A membrane-bound nucleus', 'Ribosomes', 'A cell membrane', 'DNA'], answer: 'A membrane-bound nucleus', misconception: 'DNA', explanation: 'Prokaryotes have DNA, but it sits in the cytoplasm (the nucleoid) rather than inside a nucleus.' },
      { id: 'q5', topic: 'Membrane transport', b: 0.0, question: 'The diffusion of water across a partially permeable membrane is called…', options: ['Osmosis', 'Active transport', 'Endocytosis', 'Facilitated transport'], answer: 'Osmosis', explanation: 'Osmosis is the net movement of water from a dilute to a more concentrated solution through a partially permeable membrane.' },
      { id: 'q6', topic: 'Membrane transport', b: 0.7, question: 'What does active transport require that diffusion does not?', options: ['Energy from ATP', 'A concentration gradient', 'Water', 'A nucleus'], answer: 'Energy from ATP', misconception: 'A concentration gradient', explanation: 'Active transport moves substances against their concentration gradient, which needs energy from ATP.' },
    ],
  },
  {
    id: 'history-ww2',
    courseId: 'history',
    title: 'World War II Quiz',
    questions: [
      { id: 'q1', topic: 'Timeline', b: -1.0, question: 'In which year did World War II begin in Europe?', options: ['1935', '1939', '1941', '1945'], answer: '1939', explanation: 'Germany invaded Poland on 1 September 1939; Britain and France declared war two days later.' },
      { id: 'q2', topic: 'Causes', b: -0.3, question: 'Which event led Britain and France to declare war on Germany?', options: ['The invasion of Poland', 'The annexation of Austria', 'The attack on Pearl Harbor', 'The occupation of the Rhineland'], answer: 'The invasion of Poland', misconception: 'The annexation of Austria', explanation: 'Britain and France had guaranteed Poland’s independence; the 1938 Anschluss with Austria drew protests but no declaration of war.' },
      { id: 'q3', topic: 'Timeline', b: -0.6, question: 'Which attack brought the United States into the war in December 1941?', options: ['Pearl Harbor', 'Midway', 'Dunkirk', 'Guadalcanal'], answer: 'Pearl Harbor', explanation: 'Japan attacked the US naval base at Pearl Harbor on 7 December 1941.' },
      { id: 'q4', topic: 'Major campaigns', b: 0.0, question: 'Where did the D-Day landings of June 1944 take place?', options: ['Normandy, France', 'Sicily, Italy', 'Calais, France', 'Norway'], answer: 'Normandy, France', misconception: 'Calais, France', explanation: 'The Allies landed in Normandy; a deception plan (Operation Fortitude) convinced Germany the attack would come at Calais.' },
      { id: 'q5', topic: 'Major campaigns', b: 0.5, question: 'Which battle is widely seen as the turning point on the Eastern Front?', options: ['Stalingrad', 'Kursk', 'Moscow', 'Leningrad'], answer: 'Stalingrad', misconception: 'Kursk', explanation: 'The German Sixth Army’s surrender at Stalingrad in February 1943 ended Germany’s advance in the east; Kursk confirmed the shift later that year.' },
      { id: 'q6', topic: 'Aftermath', b: 1.0, question: 'At which February 1945 conference did Allied leaders plan the postwar division of Germany?', options: ['Yalta', 'Potsdam', 'Tehran', 'Casablanca'], answer: 'Yalta', misconception: 'Potsdam', explanation: 'Roosevelt, Churchill and Stalin met at Yalta in February 1945; Potsdam followed in July–August 1945.' },
    ],
  },
  {
    id: 'ml-basics',
    courseId: 'ml-intro',
    title: 'ML Fundamentals Quiz',
    questions: [
      { id: 'q1', topic: 'Model evaluation', b: -0.3, question: 'Training error is low but validation error is high. What is the most likely problem?', options: ['Overfitting', 'Underfitting', 'Data leakage', 'A learning rate that is too low'], answer: 'Overfitting', misconception: 'Underfitting', explanation: 'The model fits the training data well but fails to generalise: the signature of overfitting.' },
      { id: 'q2', topic: 'Learning paradigms', b: -0.8, question: 'Which of these is a supervised learning task?', options: ['Predicting house prices from labelled past sales', 'Grouping customers by purchase behaviour', 'Reducing data to two dimensions for plotting', 'Finding unusual network traffic with no labels'], answer: 'Predicting house prices from labelled past sales', explanation: 'Supervised learning learns a mapping from inputs to known labels, here the sale price.' },
      { id: 'q3', topic: 'Learning paradigms', b: -0.2, question: 'k-means is…', options: ['an unsupervised clustering algorithm', 'a supervised classification algorithm', 'a regularisation technique', 'a neural network layer'], answer: 'an unsupervised clustering algorithm', explanation: 'k-means partitions unlabelled data into k clusters by minimising within-cluster distance.' },
      { id: 'q4', topic: 'Model evaluation', b: 0.6, question: 'What is the main purpose of a validation set?', options: ['Tuning hyperparameters without touching the test set', 'Training the final model', 'Replacing the test set', 'Increasing the amount of training data'], answer: 'Tuning hyperparameters without touching the test set', misconception: 'Replacing the test set', explanation: 'The validation set guides model choices; the test set is kept aside for one unbiased final estimate.' },
      { id: 'q5', topic: 'Optimisation', b: 0.4, question: 'Gradient descent updates parameters in the direction of…', options: ['the negative gradient of the loss', 'the positive gradient of the loss', 'the largest parameter', 'a random direction'], answer: 'the negative gradient of the loss', misconception: 'the positive gradient of the loss', explanation: 'The gradient points uphill; stepping against it decreases the loss.' },
      { id: 'q6', topic: 'Optimisation', b: 0.8, question: 'A learning rate that is too high typically makes the loss…', options: ['diverge or oscillate', 'decrease more smoothly', 'converge to a better minimum', 'stay exactly constant'], answer: 'diverge or oscillate', explanation: 'Steps that are too large overshoot the minimum, so the loss bounces around or blows up.' },
      { id: 'q7', topic: 'Model evaluation', b: 1.1, question: 'Precision is defined as…', options: ['TP / (TP + FP)', 'TP / (TP + FN)', '(TP + TN) / total', 'FP / (FP + TN)'], answer: 'TP / (TP + FP)', misconception: 'TP / (TP + FN)', explanation: 'Precision asks “of everything predicted positive, how much was right?”. TP / (TP + FN) is recall.' },
    ],
  },
];

const ASSIGNMENTS = [
  { id: 'as-math-1', courseId: 'math', title: 'Problem set 1: linear equations', dueOffsetDays: -6, maxPoints: 20, description: 'Solve the 10 equations in the attached sheet, showing each step. Upload a PDF or a clear photo of your working.' },
  { id: 'as-math-2', courseId: 'math', title: 'Problem set 2: quadratics', dueOffsetDays: 5, maxPoints: 20, description: 'Solve each quadratic by factoring or with the quadratic formula, and state the discriminant for each one.' },
  { id: 'as-sci-1', courseId: 'science', title: 'Labelled cell diagram', dueOffsetDays: -3, maxPoints: 10, description: 'Draw and label a plant cell and an animal cell. Mark three structures that differ between them.' },
  { id: 'as-hist-1', courseId: 'history', title: 'Essay: causes of the war', dueOffsetDays: 9, maxPoints: 50, description: 'In 800–1000 words, assess the relative importance of the Treaty of Versailles and appeasement as causes of WWII.' },
  { id: 'as-ml-1', courseId: 'ml-intro', title: 'Notebook: train/validation/test split', dueOffsetDays: 2, maxPoints: 25, description: 'Split the provided dataset 70/15/15, train a baseline model and report validation accuracy. Submit the .ipynb file.' },
  { id: 'as-ml-0', courseId: 'ml-intro', title: 'Short answer: types of learning', dueOffsetDays: -8, maxPoints: 10, description: 'Give one real-world example each of supervised, unsupervised and reinforcement learning, with one sentence of justification.' },
];

const FIRST = ['Aarav', 'Diya', 'Kabir', 'Ananya', 'Vihaan', 'Ishaan', 'Meera', 'Arjun', 'Saanvi', 'Rohan', 'Nisha', 'Aditya', 'Kavya', 'Rahul', 'Tara', 'Dev', 'Pooja', 'Sameer', 'Leela', 'Nikhil', 'Zoya', 'Harsh', 'Aditi', 'Yash', 'Ira', 'Kunal', 'Myra', 'Om', 'Riddhi', 'Siddharth', 'Tanvi', 'Uday', 'Vani', 'Neel', 'Anika', 'Parth', 'Esha', 'Farhan', 'Gauri', 'Jai'];
const COHORT = FIRST.length;
const LAST = ['Sharma', 'Iyer', 'Nair', 'Reddy', 'Gupta', 'Kulkarni', 'Das', 'Bose', 'Khan', 'Pillai', 'Joshi', 'Menon'];

export function buildDemoSeed(now) {
  const rng = mulberry32(20261203);
  const normal = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const docs = {};
  const put = (path, data) => (docs[path.join('/')] = data);
  const inst = DEMO_INSTRUCTOR;

  const users = [
    { ...inst, demoLogin: 'Instructor' },
    { ...DEMO_STUDENT, demoLogin: 'Student' },
  ];
  put(['users', inst.uid], { uid: inst.uid, email: inst.email, displayName: inst.displayName, role: 'instructor', badges: [], createdAt: now - 90 * DAY_MS });

  // --- catalogue ---
  const lecturesByCourse = {};
  for (const c of COURSES) {
    put(['public', 'data', 'courses', c.id], {
      title: c.title, description: c.description, category: c.category, level: c.level,
      instructorId: inst.uid, instructorName: inst.displayName, createdAt: now - 80 * DAY_MS,
    });
    lecturesByCourse[c.id] = c.lectures.map((title, i) => {
      const id = `${c.id}-l${i + 1}`;
      put(['public', 'data', 'lectures', id], {
        courseId: c.id, title, order: i + 1, instructorId: inst.uid, createdAt: now - 80 * DAY_MS + i,
        description: 'Sample lecture for demo mode: a short title-card video, so playback tracking can be tried out.',
        videoURL: `/demo/videos/${id}.mp4`,
      });
      return { id, title };
    });
  }
  for (const q of QUIZZES) {
    put(['public', 'data', 'quizzes', q.id], {
      courseId: q.courseId, title: q.title, description: '', instructorId: inst.uid, createdAt: now - 70 * DAY_MS,
      questions: q.questions.map(({ b: _b, misconception: _m, ambiguous: _a, ...rest }) => rest),
    });
  }
  for (const a of ASSIGNMENTS) {
    put(['public', 'data', 'assignments', a.id], {
      courseId: a.courseId, title: a.title, description: a.description, maxPoints: a.maxPoints,
      dueDate: now + a.dueOffsetDays * DAY_MS, instructorId: inst.uid, createdAt: now - 30 * DAY_MS,
    });
  }

  // --- simulated responses (2PL IRT, discrimination 1.7) ---
  function answer(question, theta) {
    if (question.ambiguous && theta > 0.2 && rng() < 0.6) {
      return { selected: question.ambiguous, correct: false };
    }
    const pCorrect = 1 / (1 + Math.exp(-1.7 * (theta - question.b)));
    if (rng() < pCorrect) return { selected: question.answer, correct: true };
    const wrong = question.options.filter((o) => o !== question.answer);
    const selected = question.misconception && rng() < 0.6 ? question.misconception : pick(wrong);
    return { selected, correct: false };
  }
  function simulateAttempt(user, quiz, theta, at) {
    const responses = quiz.questions.map((q) => ({ questionId: q.id, topic: q.topic, ...answer(q, theta) }));
    const score = responses.filter((r) => r.correct).length;
    return {
      userId: user.uid, userEmail: user.email, userName: user.displayName,
      quizId: quiz.id, quizTitle: quiz.title, courseId: quiz.courseId,
      score, totalQuestions: responses.length, percentage: Math.round((score / responses.length) * 100),
      responses, durationSec: Math.round(40 + rng() * 25 * responses.length), completedAt: at,
    };
  }

  // --- synthetic cohort ---
  for (let i = 0; i < COHORT; i++) {
    const name = `${FIRST[i]} ${pick(LAST)}`;
    const uid = `synthetic-${i + 1}`;
    const email = `${FIRST[i].toLowerCase()}.${i + 1}@example.edu`;
    const theta = 0.5 + normal(); // enrolled learners are, on average, somewhat prepared
    const engagement = rng();
    const inactive = engagement < 0.22;
    users.push({ uid, email, password: `x-${rng().toString(36).slice(2)}`, displayName: name });
    put(['users', uid], { uid, email, displayName: name, role: 'student', badges: [], synthetic: true, createdAt: now - 60 * DAY_MS });

    const enrolled = COURSES.filter(() => rng() < 0.7);
    if (!enrolled.length) enrolled.push(COURSES[i % COURSES.length]);
    for (const c of enrolled) {
      const enrolledAt = now - (25 + rng() * 20) * DAY_MS;
      const lastActivity = inactive ? now - (16 + rng() * 14) * DAY_MS : now - rng() * 4 * DAY_MS;
      const span = lastActivity - enrolledAt;
      const completed = [];
      lecturesByCourse[c.id].forEach((l, idx) => {
        if (rng() < 0.35 + 0.6 * engagement - idx * 0.1) completed.push(l.id);
      });
      for (const quiz of QUIZZES.filter((q) => q.courseId === c.id)) {
        if (rng() > 0.45 + 0.55 * engagement) continue;
        const at = enrolledAt + span * (0.3 + 0.5 * rng());
        const first = simulateAttempt({ uid, email, displayName: name }, quiz, theta, at);
        put(['users', uid, 'quizResults', `${quiz.id}-a1`], first);
        completed.push(quiz.id);
        if (first.percentage < 70 && rng() < 0.4) {
          const retake = simulateAttempt({ uid, email, displayName: name }, quiz, theta + 0.5, at + (lastActivity - at) * 0.8);
          put(['users', uid, 'quizResults', `${quiz.id}-a2`], retake);
        }
      }
      for (const a of ASSIGNMENTS.filter((x) => x.courseId === c.id)) {
        const due = now + a.dueOffsetDays * DAY_MS;
        const willSubmit = a.dueOffsetDays < 0 ? rng() < 0.25 + 0.75 * engagement : rng() < 0.3 * engagement;
        if (!willSubmit) continue;
        const submittedAt = Math.min(now - DAY_MS / 4, due - (rng() < 0.85 ? rng() * 3 * DAY_MS : -rng() * DAY_MS));
        const graded = a.dueOffsetDays < 0 && rng() < 0.7;
        const quality = 1 / (1 + Math.exp(-1.2 * (theta + 0.6)));
        put(['users', uid, 'submissions', `${a.id}-s`], {
          assignmentId: a.id, assignmentTitle: a.title, courseId: c.id, userId: uid, studentEmail: email, studentName: name,
          fileURL: '#demo-file', fileName: `${FIRST[i].toLowerCase()}_${a.id}.pdf`, fileSize: 180000 + Math.round(rng() * 900000),
          late: submittedAt > due, maxPoints: a.maxPoints,
          score: graded ? Math.max(0, Math.min(a.maxPoints, Math.round(a.maxPoints * (quality + (rng() - 0.5) * 0.2)))) : null,
          feedback: graded ? 'Graded in the demo dataset.' : '', submittedAt, gradedAt: graded ? submittedAt + DAY_MS : null,
        });
        completed.push(a.id);
      }
      put(['users', uid, 'progress', c.id], {
        userId: uid, userEmail: email, userName: name, courseId: c.id, courseTitle: c.title,
        enrolledAt, lastActivityAt: lastActivity, completedContent: completed, lectureProgress: {},
      });
    }
  }

  // --- the demo student (scripted, so the walkthrough is predictable) ---
  const me = DEMO_STUDENT;
  put(['users', me.uid], { uid: me.uid, email: me.email, displayName: me.displayName, role: 'student', createdAt: now - 21 * DAY_MS, badges: [] });
  const scripted = {
    'math-algebra': [
      { daysAgo: 12, correct: ['q1', 'q3', 'q6'] },
      { daysAgo: 9, correct: ['q1', 'q2', 'q3', 'q5', 'q6'] },
    ],
    'math-quadratics': [{ daysAgo: 6, correct: ['q3', 'q4'] }],
    'ml-basics': [{ daysAgo: 3, correct: ['q2', 'q3', 'q5', 'q6'] }],
    'science-biology': [{ daysAgo: 1, correct: ['q1', 'q2', 'q5', 'q6'] }],
  };
  let cards = [];

  for (const [quizId, runs] of Object.entries(scripted)) {
    const quiz = QUIZZES.find((q) => q.id === quizId);
    runs.forEach((run, idx) => {
      const at = now - run.daysAgo * DAY_MS;
      const responses = quiz.questions.map((q) => {
        const correct = run.correct.includes(q.id);
        const wrong = q.misconception ?? (q.ambiguous || q.options.find((o) => o !== q.answer));
        return { questionId: q.id, topic: q.topic, selected: correct ? q.answer : wrong, correct };
      });
      const score = responses.filter((r) => r.correct).length;
      const attempt = {
        userId: me.uid, userEmail: me.email, userName: me.displayName, quizId, quizTitle: quiz.title, courseId: quiz.courseId,
        score, totalQuestions: responses.length, percentage: Math.round((score / responses.length) * 100),
        responses, durationSec: 60 + responses.length * 20, completedAt: at,
      };

      put(['users', me.uid, 'quizResults', `${quizId}-a${idx + 1}`], attempt);
      const changed = cardsFromAttempt(cards, attempt, at);
      const map = new Map(cards.map((c) => [c.id, c]));
      changed.forEach((c) => map.set(c.id, c));
      cards = [...map.values()];
    });
  }
  // Two of the older cards were already reviewed successfully once, so not everything is due today.
  cards = cards.map((c, i) => (i < 2 ? reviewCard(c, 5, now - 2 * DAY_MS) : c));
  for (const c of cards) put(['users', me.uid, 'reviewCards', c.id], c);

  // Comeback (50% → 83%) and First Steps are both earned by the scripted attempts above.
  docs[`users/${me.uid}`].badges = [
    { id: 'first-quiz', name: 'First Steps', description: 'Completed your first quiz.', context: 'Algebra Basics Quiz', awardedAt: now - 12 * DAY_MS },
    { id: 'comeback', name: 'Comeback', description: 'Improved a quiz score by 30+ points on a retake.', context: 'Algebra Basics Quiz', awardedAt: now - 9 * DAY_MS },
  ];

  const myCourses = {
    math: { completed: ['math-l1', 'math-algebra', 'math-quadratics', 'as-math-1'], lp: { 'math-l2': { position: 9, duration: 24, updatedAt: now - 2 * DAY_MS } }, enrolledDaysAgo: 20, lastDaysAgo: 2 },
    'ml-intro': { completed: ['ml-intro-l1', 'ml-basics'], lp: {}, enrolledDaysAgo: 8, lastDaysAgo: 3 },
    science: { completed: ['science-l1', 'science-l2', 'science-biology'], lp: {}, enrolledDaysAgo: 5, lastDaysAgo: 1 },
  };
  for (const [courseId, p] of Object.entries(myCourses)) {
    put(['users', me.uid, 'progress', courseId], {
      userId: me.uid, userEmail: me.email, userName: me.displayName, courseId,
      courseTitle: COURSES.find((c) => c.id === courseId).title,
      enrolledAt: now - p.enrolledDaysAgo * DAY_MS, lastActivityAt: now - p.lastDaysAgo * DAY_MS,
      completedContent: p.completed, lectureProgress: p.lp,
    });
  }
  put(['users', me.uid, 'submissions', 'as-math-1-s'], {
    assignmentId: 'as-math-1', assignmentTitle: 'Problem set 1: linear equations', courseId: 'math', userId: me.uid,
    studentEmail: me.email, studentName: me.displayName, fileURL: '#demo-file', fileName: 'riya_problem_set_1.pdf', fileSize: 412000,
    late: false, maxPoints: 20, score: 17, feedback: 'Clear working throughout. Watch the sign when moving terms across in Q7.',
    submittedAt: now - 7 * DAY_MS, gradedAt: now - 5 * DAY_MS,
  });

  // --- reviews & discussion ---
  const reviewTexts = [
    [5, 'The worked examples made factoring finally click for me.'],
    [4, 'Good pace. I would like more practice problems on quadratics.'],
    [4, 'Clear explanations, and the quizzes point straight at what I got wrong.'],
    [3, 'Solid content, but the videos are short; more depth would help.'],
  ];
  let r = 0;
  for (const c of COURSES) {
    for (let k = 0; k < 2 + (r % 2); k++) {
      const [rating, text] = reviewTexts[(r + k) % reviewTexts.length];
      const reviewer = users[2 + ((r * 3 + k) % COHORT)];
      put(['public', 'data', 'courses', c.id, 'reviews', `rv${r}-${k}`], {
        userId: reviewer.uid, userEmail: reviewer.email, userName: reviewer.displayName, rating, text, createdAt: now - (10 + k) * DAY_MS,
      });
    }
    r++;
  }
  const thread = [
    ['math', users[4], 'Why does x² − 9 factor but x² + 9 doesn’t (over the reals)?', 3],
    ['ml-intro', users[7], 'Is it OK to tune hyperparameters on the test set if I only do it once?', 2],
    ['science', users[10], 'Are cell walls also only found in plants? Question 3 of the quiz confused me.', 1],
  ];
  thread.forEach(([courseId, u, text, daysAgo], idx) => {
    const id = `p${idx}`;
    put(['public', 'data', 'courses', courseId, 'posts', id], {
      courseId, instructorId: inst.uid, userId: u.uid, userEmail: u.email, userName: u.displayName,
      isInstructor: false, parentId: null, text, createdAt: now - daysAgo * DAY_MS,
    });
  });
  put(['public', 'data', 'courses', 'math', 'posts', 'p0-r'], {
    courseId: 'math', instructorId: inst.uid, userId: inst.uid, userEmail: inst.email, userName: inst.displayName, isInstructor: true,
    parentId: 'p0', text: 'Difference of squares needs a minus sign: a² − b². x² + 9 has no real roots, so it has no real linear factors.',
    createdAt: now - 2 * DAY_MS,
  });

  return { docs, users };
}

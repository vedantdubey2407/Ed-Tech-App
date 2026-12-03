// Quiz model helpers: normalisation, validation, scoring.

export const MAX_QUESTIONS = 100;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

/**
 * Older quizzes in the database have questions without ids or topics.
 * Normalise so every question has a stable id, a topic and an explanation field.
 */
export function normalizeQuiz(quiz) {
  if (!quiz) return quiz;
  const questions = (quiz.questions ?? []).map((q, i) => ({
    id: q.id ?? `q${i}`,
    question: q.question ?? '',
    options: Array.isArray(q.options) ? q.options : [],
    answer: q.answer,
    explanation: q.explanation ?? '',
    topic: (q.topic ?? '').trim() || quiz.title || 'General',
  }));
  return { ...quiz, questions };
}

/**
 * Validate a quiz draft from the instructor quiz builder.
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateQuizDraft(draft) {
  const errors = [];
  if (!draft?.title?.trim()) errors.push('Give the quiz a title.');
  if (!draft?.courseId) errors.push('Choose the course this quiz belongs to.');
  const questions = draft?.questions ?? [];
  if (questions.length === 0) errors.push('Add at least one question.');
  if (questions.length > MAX_QUESTIONS) errors.push(`A quiz can have at most ${MAX_QUESTIONS} questions.`);

  questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.question?.trim()) errors.push(`Question ${n}: the question text is empty.`);
    const options = (q.options ?? []).map((o) => o.trim());
    const filled = options.filter(Boolean);
    if (filled.length < MIN_OPTIONS) errors.push(`Question ${n}: needs at least ${MIN_OPTIONS} answer options.`);
    if (filled.length > MAX_OPTIONS) errors.push(`Question ${n}: can have at most ${MAX_OPTIONS} options.`);
    if (new Set(filled.map((o) => o.toLowerCase())).size !== filled.length) {
      errors.push(`Question ${n}: two options are identical.`);
    }
    if (!q.answer?.trim() || !filled.includes(q.answer.trim())) {
      errors.push(`Question ${n}: mark which option is correct.`);
    }
  });
  return { valid: errors.length === 0, errors };
}

/** Strip empty options and whitespace; assign ids. Call after validation. */
export function cleanQuizDraft(draft) {
  return {
    title: draft.title.trim(),
    courseId: draft.courseId,
    description: draft.description?.trim() ?? '',
    questions: draft.questions.map((q, i) => ({
      id: q.id || `q${i + 1}`,
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()).filter(Boolean),
      answer: q.answer.trim(),
      explanation: q.explanation?.trim() ?? '',
      topic: q.topic?.trim() || 'General',
    })),
  };
}

/**
 * Score a set of answers against a normalised quiz.
 * @param {object} quiz normalised quiz
 * @param {Record<string,string>} answers questionId -> chosen option
 */
export function scoreQuiz(quiz, answers) {
  const responses = quiz.questions.map((q) => {
    const selected = answers[q.id] ?? null;
    return { questionId: q.id, topic: q.topic, selected, correct: selected !== null && selected === q.answer };
  });
  const score = responses.filter((r) => r.correct).length;
  const total = quiz.questions.length;
  return {
    responses,
    score,
    totalQuestions: total,
    percentage: total ? Math.round((score / total) * 100) : 0,
  };
}

/** Per-topic breakdown of one attempt. */
export function topicBreakdown(responses) {
  const map = new Map();
  for (const r of responses) {
    const t = map.get(r.topic) ?? { topic: r.topic, correct: 0, total: 0 };
    t.total += 1;
    if (r.correct) t.correct += 1;
    map.set(r.topic, t);
  }
  return [...map.values()].sort((a, b) => a.correct / a.total - b.correct / b.total);
}

/** Fisher–Yates shuffle with an optional seeded random source. Pure. */
export function shuffled(items, random = Math.random) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Copy of a quiz with each question's options in a fresh random order. */
export function withShuffledOptions(quiz, random = Math.random) {
  return { ...quiz, questions: quiz.questions.map((q) => ({ ...q, options: shuffled(q.options, random) })) };
}

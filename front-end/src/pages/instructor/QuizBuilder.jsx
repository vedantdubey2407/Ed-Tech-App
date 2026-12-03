import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2, X } from 'lucide-react';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { useAsync, useDocumentTitle } from '../../hooks/useAsync.js';
import { Alert, Button, Card, ErrorState, Input, PageHeader, PageSkeleton, Select, Textarea } from '../../components/ui/index.jsx';
import { validateQuizDraft, MAX_OPTIONS, MIN_OPTIONS } from '../../lib/learning/quiz.js';
import { cn, friendlyError } from '../../lib/utils.js';
import NotFound from '../NotFound.jsx';

const newId = () => `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const blankQuestion = (topic = '') => ({ id: newId(), question: '', options: ['', '', '', ''], answer: '', explanation: '', topic });

export default function QuizBuilder() {
  const { quizId } = useParams();
  const [params] = useSearchParams();
  const editing = Boolean(quizId);
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  useDocumentTitle(editing ? 'Edit quiz' : 'New quiz');

  const { data, loading, error, reload } = useAsync(
    async (a) => {
      const [courses, quiz] = await Promise.all([a.listCoursesByInstructor(user.uid), editing ? a.getQuiz(quizId) : null]);
      return { courses, quiz };
    },
    [quizId, user.uid],
  );

  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data || draft) return;
    if (editing && data.quiz) {
      setDraft({
        title: data.quiz.title,
        description: data.quiz.description ?? '',
        courseId: data.quiz.courseId,
        questions: data.quiz.questions.map((q) => ({ ...q, options: [...q.options] })),
      });
    } else if (!editing) {
      setDraft({ title: '', description: '', courseId: params.get('course') || data.courses[0]?.id || '', questions: [blankQuestion()] });
    }
  }, [data, draft, editing, params]);

  const topics = useMemo(() => [...new Set((draft?.questions ?? []).map((q) => q.topic.trim()).filter(Boolean))], [draft]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || (!draft && !(editing && !data.quiz))) return <PageSkeleton />;
  if (editing && !data.quiz) return <NotFound title="Quiz not found" />;
  if (editing && data.quiz.instructorId && data.quiz.instructorId !== user.uid) return <NotFound title="This is not your quiz" />;
  if (!data.courses.length) return <NotFound title="Create a course first" message="Quizzes belong to a course. Create one, then add quizzes to it." />;

  const update = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const updateQ = (i, patch) => setDraft((d) => ({ ...d, questions: d.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) }));
  const move = (i, dir) =>
    setDraft((d) => {
      const qs = [...d.questions];
      const j = i + dir;
      if (j < 0 || j >= qs.length) return d;
      [qs[i], qs[j]] = [qs[j], qs[i]];
      return { ...d, questions: qs };
    });

  async function save() {
    const { valid, errors: errs } = validateQuizDraft(draft);
    setErrors(errs);
    if (!valid) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await api.updateQuiz(quizId, draft);
        toast('Quiz updated', { tone: 'good' });
      } else {
        await api.createQuiz(draft, user);
        toast('Quiz published', { tone: 'good' });
      }
      navigate(`/teach/courses/${draft.courseId}?tab=quizzes`);
    } catch (err) {
      setErrors([friendlyError(err)]);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Quiz builder"
        title={editing ? `Edit “${data.quiz.title}”` : 'New quiz'}
        description="Tag each question with a topic: topics drive learners' mastery estimates. Explanations are shown right after each answer."
      />
      {errors.length > 0 && (
        <Alert tone="bad" className="mb-6">
          <div className="font-semibold">Fix these before saving:</div>
          <ul className="mt-1 list-inside list-disc">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
      )}
      {editing && (
        <Alert tone="warn" className="mb-6">
          Edits apply to future attempts. Past attempts keep the score they were given at the time.
        </Alert>
      )}

      <Card className="mb-6 space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_16rem]">
          <Input label="Quiz title" value={draft.title} onChange={(e) => update({ title: e.target.value })} maxLength={160} />
          <Select label="Course" value={draft.courseId} onChange={(e) => update({ courseId: e.target.value })} disabled={editing}>
            {data.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
        </div>
        <Textarea label="Description (optional)" rows={2} value={draft.description} onChange={(e) => update({ description: e.target.value })} />
      </Card>

      <datalist id="topic-options">
        {topics.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      <div className="space-y-4">
        {draft.questions.map((q, i) => (
          <Card key={q.id} className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-lg font-semibold">Question {i + 1}</span>
              <div className="flex gap-1">
                <IconBtn label="Move up" onClick={() => move(i, -1)} disabled={i === 0} icon={ArrowUp} />
                <IconBtn label="Move down" onClick={() => move(i, 1)} disabled={i === draft.questions.length - 1} icon={ArrowDown} />
                <IconBtn
                  label="Duplicate"
                  icon={Copy}
                  onClick={() => setDraft((d) => ({ ...d, questions: [...d.questions.slice(0, i + 1), { ...q, id: newId(), options: [...q.options] }, ...d.questions.slice(i + 1)] }))}
                />
                <IconBtn
                  label="Delete question"
                  icon={Trash2}
                  disabled={draft.questions.length === 1}
                  onClick={() => setDraft((d) => ({ ...d, questions: d.questions.filter((_, j) => j !== i) }))}
                />
              </div>
            </div>
            <div className="space-y-4">
              <Textarea label="Question" rows={2} value={q.question} onChange={(e) => updateQ(i, { question: e.target.value })} />
              <Input label="Topic" list="topic-options" value={q.topic} onChange={(e) => updateQ(i, { topic: e.target.value })} placeholder="e.g. Linear equations" />
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Options (select the correct one)</legend>
                <div className="space-y-2">
                  {q.options.map((opt, k) => {
                    const isAnswer = opt.trim() && q.answer === opt.trim();
                    return (
                      <div key={k} className={cn('flex items-center gap-2 rounded-lg border px-2 py-1.5', isAnswer ? 'border-good bg-good-soft/50' : 'border-line')}>
                        <input
                          type="radio"
                          name={`answer-${q.id}`}
                          aria-label={`Mark option ${k + 1} correct`}
                          checked={Boolean(isAnswer)}
                          disabled={!opt.trim()}
                          onChange={() => updateQ(i, { answer: opt.trim() })}
                          className="h-4 w-4 accent-[var(--color-good)]"
                        />
                        <input
                          aria-label={`Option ${k + 1}`}
                          value={opt}
                          onChange={(e) => {
                            const options = [...q.options];
                            const wasAnswer = q.answer === options[k].trim();
                            options[k] = e.target.value;
                            updateQ(i, { options, ...(wasAnswer ? { answer: e.target.value.trim() } : {}) });
                          }}
                          placeholder={`Option ${k + 1}`}
                          className="min-w-0 flex-1 bg-transparent px-1 py-1 text-sm focus:outline-none"
                        />
                        {q.options.length > MIN_OPTIONS && (
                          <IconBtn
                            label={`Remove option ${k + 1}`}
                            icon={X}
                            onClick={() => {
                              const removed = q.options[k].trim();
                              updateQ(i, { options: q.options.filter((_, j) => j !== k), ...(q.answer === removed ? { answer: '' } : {}) });
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
                {q.options.length < MAX_OPTIONS && (
                  <button type="button" onClick={() => updateQ(i, { options: [...q.options, ''] })} className="mt-2 text-sm font-medium text-brand hover:underline">
                    + Add option
                  </button>
                )}
              </fieldset>
              <Textarea
                label="Explanation"
                rows={2}
                value={q.explanation}
                onChange={(e) => updateQ(i, { explanation: e.target.value })}
                hint="Why the answer is right, and ideally why the most tempting wrong answer is wrong."
              />
            </div>
          </Card>
        ))}
      </div>

      <div className="sticky bottom-4 mt-6 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/95 p-3 shadow-[var(--shadow-lift)] backdrop-blur">
        <Button variant="secondary" onClick={() => setDraft((d) => ({ ...d, questions: [...d.questions, blankQuestion(d.questions.at(-1)?.topic ?? '')] }))}>
          <Plus className="h-4 w-4" aria-hidden /> Add question
        </Button>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-muted sm:inline">{draft.questions.length} questions</span>
          <Button onClick={save} loading={busy}>
            {editing ? 'Save changes' : 'Publish quiz'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function IconBtn({ label, icon: Icon, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className="rounded-md p-1.5 text-muted hover:bg-sunken hover:text-ink disabled:opacity-30" {...props}>
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}

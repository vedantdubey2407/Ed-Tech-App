import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi, useAuth, useToast } from '../../contexts/AppContext.jsx';
import { Alert, Button, Card, Input, PageHeader, Select, Textarea } from '../../components/ui/index.jsx';
import { friendlyError } from '../../lib/utils.js';
import { useDocumentTitle } from '../../hooks/useAsync.js';

export const CATEGORIES = ['Mathematics', 'Science', 'History', 'Computer Science', 'Languages', 'Business', 'Arts', 'General'];

export default function NewCourse() {
  useDocumentTitle('New course');
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', description: '', category: 'General', level: 'Beginner' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const id = await api.createCourse(form, user);
      toast('Course created. Add your first lecture next.', { tone: 'good' });
      navigate(`/teach/courses/${id}?tab=lectures`);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Teaching" title="Create a course" description="You can add lectures, quizzes and assignments right after this step." />
      <Card className="p-6">
        {error && (
          <Alert tone="bad" className="mb-4">
            {error}
          </Alert>
        )}
        <form onSubmit={submit} className="space-y-5">
          <Input label="Course title" value={form.title} onChange={set('title')} maxLength={120} required placeholder="e.g. Introduction to Statistics" />
          <Textarea label="Description" value={form.description} onChange={set('description')} maxLength={2000} required hint="What will learners be able to do after the course?" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Category" value={form.category} onChange={set('category')}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Select label="Level" value={form.level} onChange={set('level')}>
              {['Beginner', 'Intermediate', 'Advanced'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" type="button" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy} disabled={!form.title.trim() || !form.description.trim()}>
              Create course
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

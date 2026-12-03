import { useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { useAsync, useDocumentTitle } from '../hooks/useAsync.js';
import { useAuth } from '../contexts/AppContext.jsx';
import { CourseCard } from '../components/learning/index.jsx';
import { Button, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui/index.jsx';
import { cn } from '../lib/utils.js';

export default function Catalog() {
  useDocumentTitle('Courses');
  const { user } = useAuth();
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('All');
  const { data, loading, error, reload } = useAsync(async (api) => {
    const [courses, enrollments] = await Promise.all([api.listCourses(), user ? api.listEnrollmentsForUser(user.uid) : []]);
    return { courses, enrolled: new Set(enrollments.map((e) => e.courseId ?? e.id)) };
  }, [user?.uid]);

  const categories = useMemo(() => ['All', ...new Set((data?.courses ?? []).map((c) => c.category || 'General'))], [data]);
  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    return (data?.courses ?? []).filter(
      (c) =>
        (category === 'All' || (c.category || 'General') === category) &&
        (!q || c.title.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)),
    );
  }, [data, term, category]);

  return (
    <div>
      <PageHeader eyebrow="Catalogue" title="Find your next course" description="Every course combines lectures, quizzes with worked explanations, and graded assignments." />
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative flex-1 md:max-w-sm">
          <span className="sr-only">Search courses</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search by title or topic"
            className="w-full rounded-lg border border-line-strong bg-surface py-2.5 pl-9 pr-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </label>
        <div className="scrollbar-none flex gap-1.5 overflow-x-auto">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={cn(
                'whitespace-nowrap rounded-full border px-3 py-1.5 text-sm',
                category === c ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-surface text-ink-soft hover:border-ink-soft',
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={data.courses.length ? 'No courses match' : 'No courses yet'}
          action={
            data.courses.length ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setTerm('');
                  setCategory('All');
                }}
              >
                Clear filters
              </Button>
            ) : null
          }
        >
          {data.courses.length ? 'Try a different search term or category.' : 'Instructors have not published any courses yet.'}
        </EmptyState>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <div key={c.id} className="relative">
              <CourseCard course={c} />
              {data.enrolled.has(c.id) && (
                <span className="absolute right-3 top-3 rounded-full bg-paper px-2 py-0.5 text-xs font-medium text-brand shadow-sm">Enrolled</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

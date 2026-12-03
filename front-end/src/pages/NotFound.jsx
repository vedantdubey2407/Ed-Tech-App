import { Compass } from 'lucide-react';
import { Button, EmptyState } from '../components/ui/index.jsx';
import { useDocumentTitle } from '../hooks/useAsync.js';

export default function NotFound({ title = 'Page not found', message = 'The link may be broken, or the item may have been removed.' }) {
  useDocumentTitle(title);
  return (
    <EmptyState icon={Compass} title={title} action={<Button to="/">Go to dashboard</Button>} className="mx-auto mt-10 max-w-lg">
      {message}
    </EmptyState>
  );
}

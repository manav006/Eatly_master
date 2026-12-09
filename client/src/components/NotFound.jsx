import { Compass } from 'lucide-react';
import Button from './ui/Button.jsx';
import EmptyState from './ui/EmptyState.jsx';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <EmptyState
        icon={Compass}
        title="Page not found"
        text="The page you are looking for does not exist or may have moved."
        action={<Button to="/">Go to home</Button>}
      />
    </div>
  );
}

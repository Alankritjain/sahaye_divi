import { Link } from 'react-router-dom';
import { Construction } from 'lucide-react';

/**
 * Honest placeholder for a menu item whose screen has not been built yet.
 * Listed in PROJECT_STATUS.md. Replace the route in App.tsx when the real page exists.
 */
export default function NotBuiltYet({ title }: { title: string }) {
  return (
    <div className="card max-w-xl mx-auto text-center py-12">
      <Construction className="w-10 h-10 mx-auto mb-4 text-primary" aria-hidden="true" />
      <h1 className="font-heading font-bold text-xl text-text mb-2">{title}</h1>
      <p className="text-text-muted text-sm mb-6">
        This screen is not built yet. It is planned in the implementation plan and
        is intentionally not showing any fake data.
      </p>
      <Link to="/" className="btn-outline">Back to home</Link>
    </div>
  );
}

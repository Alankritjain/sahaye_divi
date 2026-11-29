import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="card max-w-md text-center">
        <ShieldAlert className="w-10 h-10 mx-auto mb-4 text-emergency" aria-hidden="true" />
        <h1 className="font-heading font-bold text-xl text-text mb-2">Access not allowed</h1>
        <p className="text-text-muted text-sm mb-6">
          Your account role does not have permission to open this page.
        </p>
        <Link to="/login" className="btn-primary">Go to login</Link>
      </div>
    </div>
  );
}

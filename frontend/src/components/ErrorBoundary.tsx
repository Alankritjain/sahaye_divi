import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-bg">
          <div className="card max-w-md w-full text-center">
            <div className="flex justify-center mb-4">
              <AlertTriangle className="w-12 h-12 text-emergency" />
            </div>
            <h2 className="text-xl font-heading font-bold text-text mb-2">Something went wrong</h2>
            <p className="text-text-muted text-sm mb-4">{this.state.error?.message}</p>
            <button
              className="btn-primary"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

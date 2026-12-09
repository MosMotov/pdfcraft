'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { logger } from '@/lib/utils/logger';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    logger.error('Page error:', error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[hsl(var(--color-background))]">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[hsl(var(--color-muted))] flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-[hsl(var(--color-destructive))]" strokeWidth={1.5} />
        </div>
        
        <div className="space-y-2">
          <h1 className="text-2xl font-medium text-[hsl(var(--color-foreground))]">
            Something went wrong
          </h1>
          <p className="text-[hsl(var(--color-muted-foreground))]">
            An unexpected error occurred. Please try again.
          </p>
          {error.digest && (
            <p className="text-xs text-[hsl(var(--color-muted-foreground))] font-mono">
              Error ID: {error.digest}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={reset}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[hsl(var(--color-primary))] text-[hsl(var(--color-primary-foreground))] text-sm font-medium hover:bg-[hsl(var(--color-primary-hover))] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Try again
          </button>
          <button
            onClick={() => window.location.href = '/'}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] text-[hsl(var(--color-foreground))] text-sm font-medium hover:bg-[hsl(var(--color-muted))] transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Go home
          </button>
        </div>
      </div>
    </div>
  );
}

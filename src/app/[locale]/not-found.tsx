'use client';

import { FileQuestion, Home, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[hsl(var(--color-background))]">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[hsl(var(--color-muted))] flex items-center justify-center">
          <FileQuestion className="w-6 h-6 text-[hsl(var(--color-muted-foreground))]" strokeWidth={1.5} />
        </div>
        
        <div className="space-y-2">
          <h1 className="text-2xl font-medium text-[hsl(var(--color-foreground))]">
            Page not found
          </h1>
          <p className="text-[hsl(var(--color-muted-foreground))]">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[hsl(var(--color-primary))] text-[hsl(var(--color-primary-foreground))] text-sm font-medium hover:bg-[hsl(var(--color-primary-hover))] transition-colors"
          >
            <Home className="w-4 h-4" />
            Go home
          </Link>
          <button
            onClick={() => typeof window !== 'undefined' && window.history.back()}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg border border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] text-[hsl(var(--color-foreground))] text-sm font-medium hover:bg-[hsl(var(--color-muted))] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Go back
          </button>
        </div>
      </div>
    </div>
  );
}

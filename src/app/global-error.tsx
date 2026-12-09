'use client';

import { useEffect } from 'react';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error('Global error:', error);
  }, [error]);

  const btn = {
    height: '2.5rem',
    padding: '0 1rem',
    borderRadius: '0.5rem',
    fontSize: '0.875rem',
    fontWeight: 500,
    cursor: 'pointer',
    fontFamily: 'inherit',
  } as const;

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
          backgroundColor: '#fafafa',
          color: '#171717',
        }}
      >
        <div style={{ padding: '2rem', maxWidth: '420px' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 500, letterSpacing: '-0.01em', margin: '0 0 0.5rem' }}>
            Something went wrong
          </h1>
          <p style={{ color: '#616161', lineHeight: 1.5, margin: '0 0 1.5rem' }}>
            The page failed to load. Your files were not uploaded anywhere.
          </p>
          {error.digest && (
            <p style={{ fontSize: '0.75rem', color: '#616161', margin: '0 0 1.5rem', fontFamily: 'ui-monospace, monospace' }}>
              ref {error.digest}
            </p>
          )}
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button onClick={reset} style={{ ...btn, background: '#2563eb', color: '#fff', border: '1px solid #2563eb' }}>
              Try again
            </button>
            <button
              onClick={() => (window.location.href = '/')}
              style={{ ...btn, background: '#fff', color: '#171717', border: '1px solid #e5e5e5' }}
            >
              Go home
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}

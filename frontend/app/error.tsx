'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('App error:', error);
  }, [error]);

  return (
    <div style={{ minHeight: '50vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
      <p style={{ fontSize: 18, color: '#b91c1c' }}>Etwas ist schiefgelaufen.</p>
      <button
        type="button"
        onClick={reset}
        style={{ padding: '8px 16px', backgroundColor: 'var(--primary)', color: 'var(--text-inverse)', border: 'none', borderRadius: 8, cursor: 'pointer' }}
      >
        Erneut versuchen
      </button>
      <a href="/" style={{ fontSize: 14, color: '#6b7280' }}>Zur Startseite</a>
    </div>
  );
}

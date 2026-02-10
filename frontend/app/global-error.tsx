'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="de">
      <body style={{ margin: 0, fontFamily: 'Arial, sans-serif', padding: 24, background: '#fff', color: '#111' }}>
        <h1 style={{ color: '#b91c1c' }}>Fehler</h1>
        <p>Etwas ist schiefgelaufen. Bitte Seite neu laden oder Einstellungen prüfen.</p>
        <button
          type="button"
          onClick={reset}
          style={{ padding: '8px 16px', backgroundColor: 'var(--primary)', color: 'var(--text-inverse)', border: 'none', borderRadius: 8, cursor: 'pointer', marginRight: 8 }}
        >
          Erneut versuchen
        </button>
        <a href="/" style={{ color: '#6b7280' }}>Zur Startseite</a>
      </body>
    </html>
  );
}

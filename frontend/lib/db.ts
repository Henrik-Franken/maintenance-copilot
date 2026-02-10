import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

const pool =
  typeof connectionString === 'string' && connectionString.length > 0
    ? new Pool({
        connectionString,
        connectionTimeoutMillis: 8000,
      })
    : null;

export async function query<T = unknown>(
  text: string,
  params?: (string | number | null | boolean)[]
): Promise<{ rows: T[]; rowCount: number }> {
  if (!pool) {
    throw new Error('DATABASE_URL is not set. Bitte in .env konfigurieren.');
  }
  try {
    const result = await pool.query(text, params);
    return { rows: (result.rows as T[]) || [], rowCount: result.rowCount ?? 0 };
  } catch (error) {
    // Verbesserte Fehlermeldungen für häufige Verbindungsprobleme
    if (error instanceof Error) {
      if (error.message.includes('ECONNREFUSED') || error.message.includes('ECONNRESET')) {
        throw new Error('Datenbankverbindung fehlgeschlagen. Ist PostgreSQL gestartet? (z. B. docker compose up postgres)');
      }
      if (error.message.includes('timeout')) {
        throw new Error('Datenbankverbindung Timeout. Ist PostgreSQL erreichbar?');
      }
    }
    throw error;
  }
}

export function isDbConfigured(): boolean {
  return Boolean(
    typeof connectionString === 'string' && connectionString.length > 0
  );
}

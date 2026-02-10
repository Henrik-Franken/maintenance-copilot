import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';

type TableInfo = {
  tableName: string;
  rowCount: number;
  columns: Array<{
    columnName: string;
    dataType: string;
    isNullable: string;
    columnDefault: string | null;
  }>;
  sampleRows?: unknown[];
};

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'DATABASE_URL is not set' },
      { status: 400 }
    );
  }

  try {
    // Hole alle Tabellen im public Schema
    const tablesResult = await query<{ table_name: string }>(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    const tables: TableInfo[] = [];

    // Whitelist für erlaubte Tabellennamen (Security: SQL Injection Prevention)
    // Nur Tabellen aus information_schema sind erlaubt
    const allowedTableNames = new Set(tablesResult.rows.map(r => r.table_name.toLowerCase()));

    for (const { table_name } of tablesResult.rows) {
      // Security: Validierung - nur erlaubte Tabellennamen verwenden
      const normalizedTableName = table_name.toLowerCase();
      if (!allowedTableNames.has(normalizedTableName)) {
        console.warn(`Skipping table ${table_name} - not in whitelist`);
        continue;
      }

      // Security: Tabellennamen mit pg_quote_ident escapen (wird von PostgreSQL unterstützt)
      // Für zusätzliche Sicherheit: Nur alphanumerische Zeichen, Unterstriche und Anführungszeichen erlauben
      if (!/^[a-zA-Z_][a-zA-Z0-9_"]*$/.test(table_name)) {
        console.warn(`Skipping table ${table_name} - invalid characters`);
        continue;
      }

      // Hole Zeilenanzahl
      let rowCount = 0;
      try {
        // Security: Tabellennamen mit pg_quote_ident escapen (PostgreSQL-Funktion)
        // Da wir bereits validiert haben, können wir sicher escapen
        const escapedTableName = table_name.includes('"') 
          ? `"${table_name.replace(/"/g, '""')}"` 
          : `"${table_name}"`;
        const countResult = await query<{ count: string }>(
          `SELECT COUNT(*) as count FROM ${escapedTableName}`
        );
        rowCount = parseInt(countResult.rows[0]?.count || '0', 10);
      } catch (err) {
        console.error(`Error counting rows in ${table_name}:`, err);
      }

      // Hole Spalten-Informationen
      const columnsResult = await query<{
        column_name: string;
        data_type: string;
        is_nullable: string;
        column_default: string | null;
      }>(`
        SELECT 
          column_name,
          data_type,
          is_nullable,
          column_default
        FROM information_schema.columns
        WHERE table_schema = 'public' 
          AND table_name = $1
        ORDER BY ordinal_position
      `, [table_name]);

      // Hole Sample-Daten (max 5 Zeilen)
      let sampleRows: unknown[] = [];
      try {
        // Security: Tabellennamen bereits validiert, aber trotzdem vorsichtig escapen
        const escapedTableName = table_name.includes('"') 
          ? `"${table_name.replace(/"/g, '""')}"` 
          : `"${table_name}"`;
        const sampleResult = await query(
          `SELECT * FROM ${escapedTableName} LIMIT 5`
        );
        sampleRows = sampleResult.rows;
      } catch (err) {
        console.error(`Error fetching sample from ${table_name}:`, err);
      }

      tables.push({
        tableName: table_name,
        rowCount,
        columns: columnsResult.rows.map(col => ({
          columnName: col.column_name,
          dataType: col.data_type,
          isNullable: col.is_nullable,
          columnDefault: col.column_default,
        })),
        sampleRows: sampleRows.length > 0 ? sampleRows : undefined,
      });
    }

    return NextResponse.json({ tables });
  } catch (err) {
    console.error('Database overview error:', err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Failed to fetch database overview',
      },
      { status: 500 }
    );
  }
}


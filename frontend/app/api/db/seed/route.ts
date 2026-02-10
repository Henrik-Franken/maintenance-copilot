import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import { query, isDbConfigured } from '@/lib/db';

export async function POST() {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'DATABASE_URL is not set' },
      { status: 400 }
    );
  }
  const migrationsDir = path.join(process.cwd(), '..', 'migrations');
  const filePath = path.join(migrationsDir, '03_seed_demo.sql');
  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: '03_seed_demo.sql not found' },
      { status: 500 }
    );
  }
  try {
    const sql = fs.readFileSync(filePath, 'utf-8');
    const stmt = sql
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n')
      .trim();
    if (stmt.endsWith(';')) {
      await query(stmt);
    } else {
      await query(stmt + ';');
    }
    return NextResponse.json({ success: true, message: 'Demo-Daten eingefügt.' });
  } catch (err) {
    console.error('Seed error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Seed failed' },
      { status: 500 }
    );
  }
}

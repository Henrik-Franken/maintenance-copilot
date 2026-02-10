import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({
      configured: false,
      connected: false,
      error: 'DATABASE_URL is not set',
    });
  }
  try {
    await query('SELECT 1');
    return NextResponse.json({ configured: true, connected: true });
  } catch (err) {
    return NextResponse.json({
      configured: true,
      connected: false,
      error: err instanceof Error ? err.message : 'Connection failed',
    });
  }
}

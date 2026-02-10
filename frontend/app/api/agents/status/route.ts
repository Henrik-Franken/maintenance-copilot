import { NextResponse } from 'next/server';

const AGENTS_URL = process.env.AGENTS_URL || 'http://localhost:8000';
const AGENTS_TIMEOUT_MS = 5000;

export async function GET() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AGENTS_TIMEOUT_MS);
  try {
    const res = await fetch(`${AGENTS_URL}/status`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 0 },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return NextResponse.json({ last_state: {}, steps: [] }, { status: 200 });
    return NextResponse.json({ last_state: data.last_state ?? {}, steps: data.steps ?? [] });
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name !== 'AbortError') {
      console.error('Agents status fetch error:', err.message);
    }
    return NextResponse.json({ last_state: {}, steps: [] }, { status: 200 });
  }
}

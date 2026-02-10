import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const proposalId = searchParams.get('proposalId');
  const sparePartId = searchParams.get('sparePartId');
  
  if (sparePartId) {
    try {
      const { rows } = await query(
        'SELECT * FROM "Spares" WHERE id = $1',
        [sparePartId]
      );
      return NextResponse.json(rows.length > 0 ? rows[0] : null);
    } catch (err) {
      console.error('Fehler beim Laden der Spares:', err);
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Unknown error' },
        { status: 500 }
      );
    }
  }
  
  if (proposalId) {
    // Hole Proposal zuerst, um die Spare Part ID zu bekommen
    try {
      const { rows: proposalRows } = await query(
        'SELECT "Proposed Spare Part" FROM "Maintenance Proposal" WHERE id = $1',
        [proposalId]
      );
      if (proposalRows.length === 0 || !(proposalRows[0] as { 'Proposed Spare Part'?: number })['Proposed Spare Part']) {
        return NextResponse.json(null);
      }
      const sparePartId = (proposalRows[0] as { 'Proposed Spare Part': number })['Proposed Spare Part'];
      const { rows } = await query(
        'SELECT * FROM "Spares" WHERE id = $1',
        [sparePartId]
      );
      return NextResponse.json(rows.length > 0 ? rows[0] : null);
    } catch (err) {
      console.error('Fehler beim Laden der Spares:', err);
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Unknown error' },
        { status: 500 }
      );
    }
  }
  try {
    const { rows } = await query(
      'SELECT * FROM "Spares" ORDER BY "Part Type"'
    );
    return NextResponse.json(rows);
  } catch (err) {
    console.error('Fehler beim Laden der Spares:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

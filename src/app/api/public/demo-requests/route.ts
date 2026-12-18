import { NextRequest, NextResponse } from 'next/server';
import { getOwnerPool } from '@/lib/db/pool';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const institutionName = String(body.institutionName || '').trim().slice(0, 240);
  const phone = String(body.phone || '').trim().slice(0, 30);
  const institutionType = String(body.institutionType || 'School').trim().slice(0, 100);
  const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim().slice(0, 240) : null;

  if (!institutionName || !phone) {
    return NextResponse.json(
      { error: 'Institution name and phone number are required.' },
      { status: 400 }
    );
  }

  try {
    const pool = getOwnerPool();
    const res = await pool.query(
      `INSERT INTO demo_requests (institution_name, phone, institution_type, email, status)
       VALUES ($1, $2, $3, $4, 'NEW')
       RETURNING id, institution_name, phone, institution_type, status, created_at`,
      [institutionName, phone, institutionType, email]
    );
    return NextResponse.json({ ok: true, demoRequest: res.rows[0] }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to save inquiry.' },
      { status: 500 }
    );
  }
}

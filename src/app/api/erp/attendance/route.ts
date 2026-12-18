import { NextRequest, NextResponse } from 'next/server';
import { requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { saveAttendanceBatch } from '@/lib/phase3/service';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const authRes = await requireTenantApiContext(req, {
    requestedInstitutionId: (body.institutionId as string | undefined) ?? undefined,
    allowedRoles: STAFF_ROLES,
  });
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const records = Array.isArray(body.records)
    ? (body.records as {
        studentId: string;
        studentName: string;
        rollNumber: string;
        className: string;
        date: string;
        status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
      }[])
    : [];

  if (records.length === 0) {
    return NextResponse.json({ error: 'At least one attendance record is required.' }, { status: 400 });
  }

  try {
    const result = await withTenantTransaction(ctx, async (client) => {
      const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1`, [
        ctx.institutionId,
      ]);
      const sessionName =
        (typeof body.sessionName === 'string' && body.sessionName.trim()) ||
        String(instRes.rows[0]?.academic_session || '2026-2027');

      return saveAttendanceBatch(client, {
        institutionId: ctx.institutionId,
        sessionName,
        actorUserId: ctx.userId,
        actorName: ctx.fullName,
        records,
      });
    });

    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save attendance.' },
      { status: 400 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_ROLES, requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { createExamination, saveExamMarksBatch } from '@/lib/phase3/service';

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
  const action = String(body.action || '');

  if (action === 'DELETE_EXAM' && !ADMIN_ROLES.has(ctx.roleCode)) {
    return NextResponse.json({ error: 'Only admin roles can delete examinations.' }, { status: 403 });
  }

  try {
    const result = await withTenantTransaction(ctx, async (client) => {
      const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1`, [
        ctx.institutionId,
      ]);
      const sessionName =
        (typeof body.sessionName === 'string' && body.sessionName.trim()) ||
        String(instRes.rows[0]?.academic_session || '2026-2027');

      if (action === 'CREATE_EXAM') {
        const exam = await createExamination(client, {
          institutionId: ctx.institutionId,
          sessionName,
          name: String(body.name || ''),
          type: String(body.type || 'UNIT_TEST'),
          className: typeof body.className === 'string' ? body.className : 'ALL',
          sectionName: typeof body.sectionName === 'string' ? body.sectionName : 'ALL',
          subjectName: typeof body.subjectName === 'string' ? body.subjectName : 'ALL',
          maxMarks: Number(body.maxMarks || 100),
          passMarks: Number(body.passMarks ?? 40),
          startDate: String(body.startDate || new Date().toISOString().split('T')[0]),
          endDate: String(body.endDate || new Date().toISOString().split('T')[0]),
        });
        return { exam };
      }

      if (action === 'DELETE_EXAM') {
        await client.query(`DELETE FROM examinations WHERE institution_id = $1 AND id = $2`, [
          ctx.institutionId,
          String(body.examId),
        ]);
        return { deleted: true };
      }

      if (action === 'SAVE_MARKS') {
        const marks = Array.isArray(body.marks) ? body.marks : [];
        return saveExamMarksBatch(client, {
          institutionId: ctx.institutionId,
          sessionName,
          actorUserId: ctx.userId,
          marks: marks as {
            examId: string;
            studentId: string;
            studentName: string;
            className: string;
            subjectName: string;
            maxMarks: number;
            passMarks: number;
            marksObtained: number;
          }[],
        });
      }

      throw new Error(`Unsupported exam action: ${action}`);
    });

    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Examination operation failed.' },
      { status: 400 }
    );
  }
}

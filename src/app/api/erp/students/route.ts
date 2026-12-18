import { NextRequest, NextResponse } from 'next/server';
import { requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { admitStudent } from '@/lib/phase2/service';

export async function GET(req: NextRequest) {
  const authRes = await requireTenantApiContext(req);
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const page = Math.max(1, Number(req.nextUrl.searchParams.get('page') || 1));
  const limit = Math.min(200, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 50)));
  const offset = (page - 1) * limit;
  const search = (req.nextUrl.searchParams.get('search') || '').trim().toLowerCase();
  const className = (req.nextUrl.searchParams.get('className') || '').trim();
  const sessionName = (req.nextUrl.searchParams.get('session') || '').trim();

  try {
    const data = await withTenantTransaction(ctx, async (client) => {
      const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1`, [
        ctx.institutionId,
      ]);
      const targetSession = sessionName || String(instRes.rows[0]?.academic_session || '2026-2027');

      const params: unknown[] = [ctx.institutionId, targetSession];
      let where = `institution_id = $1 AND session_name = $2`;
      if (className && className !== 'ALL') {
        params.push(className);
        where += ` AND class_name = $${params.length}`;
      }
      if (search) {
        params.push(`%${search}%`);
        where += ` AND (LOWER(first_name || ' ' || last_name) LIKE $${params.length} OR LOWER(admission_number) LIKE $${params.length} OR LOWER(roll_number) LIKE $${params.length})`;
      }

      const countRes = await client.query(`SELECT COUNT(*)::INT AS total FROM students WHERE ${where}`, params);
      params.push(limit, offset);
      const rowsRes = await client.query(
        `SELECT * FROM students WHERE ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params
      );

      return {
        total: Number(countRes.rows[0]?.total || 0),
        page,
        limit,
        students: rowsRes.rows,
      };
    });

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list students.' },
      { status: 500 }
    );
  }
}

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

  try {
    const student = await withTenantTransaction(ctx, async (client) => {
      const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1`, [
        ctx.institutionId,
      ]);
      const targetSession =
        (typeof body.sessionName === 'string' && body.sessionName.trim()) ||
        String(instRes.rows[0]?.academic_session || '2026-2027');

      return admitStudent(client, {
        institutionId: ctx.institutionId,
        sessionName: targetSession,
        actorUserId: ctx.userId,
        input: {
          admissionNumber: String(body.admissionNumber || ''),
          rollNumber: String(body.rollNumber || ''),
          firstName: String(body.firstName || ''),
          lastName: typeof body.lastName === 'string' ? body.lastName : '',
          gender: (body.gender as 'MALE' | 'FEMALE' | 'OTHER') || 'MALE',
          dob: typeof body.dob === 'string' ? body.dob : undefined,
          bloodGroup: typeof body.bloodGroup === 'string' ? body.bloodGroup : undefined,
          category: typeof body.category === 'string' ? body.category : undefined,
          admissionDate: typeof body.admissionDate === 'string' ? body.admissionDate : undefined,
          className: String(body.className || ''),
          sectionName: String(body.sectionName || 'Section A'),
          parentName: String(body.parentName || ''),
          parentPhone: String(body.parentPhone || ''),
          parentEmail: typeof body.parentEmail === 'string' ? body.parentEmail : undefined,
          emergencyPhone: String(body.emergencyPhone || body.parentPhone || ''),
          address: typeof body.address === 'string' ? body.address : '',
          totalFeePaise: Number(body.totalFeePaise || 0),
          discountRuleId: typeof body.discountRuleId === 'string' ? body.discountRuleId : null,
          portalLoginId: typeof body.portalLoginId === 'string' ? body.portalLoginId : undefined,
        },
      });
    });

    return NextResponse.json({ student }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to admit student.';
    const status = message.includes('duplicate key') || message.includes('unique') ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_ROLES, requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
import { getOwnerPool } from '@/lib/db/pool';
import { withTenantTransaction } from '@/lib/tenant/context';
import {
  provisionStudentPortalCredentials,
  updateStudentProfile,
} from '@/lib/phase2/academicsService';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: studentId } = await context.params;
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
    // Handle explicit Portal Login ID & Password update via Better Auth scrypt
    if (body.action === 'UPDATE_PORTAL_CREDENTIALS') {
      const credRes = await provisionStudentPortalCredentials({
        institutionId: ctx.institutionId,
        studentId,
        portalLoginId: String(body.portalLoginId || ''),
        plainPassword: String(body.portalPassword || ''),
        actorUserId: ctx.userId,
      });
      if (!credRes.ok) {
        return NextResponse.json({ error: credRes.error }, { status: credRes.status });
      }
      return NextResponse.json({ ok: true, portalLoginId: credRes.portalLoginId });
    }

    const updated = await withTenantTransaction(ctx, async (client) =>
      updateStudentProfile(client, {
        institutionId: ctx.institutionId,
        studentId,
        actorUserId: ctx.userId,
        updates: {
          firstName: typeof body.firstName === 'string' ? body.firstName : undefined,
          lastName: typeof body.lastName === 'string' ? body.lastName : undefined,
          rollNumber: typeof body.rollNumber === 'string' ? body.rollNumber : undefined,
          gender: body.gender as 'MALE' | 'FEMALE' | 'OTHER' | undefined,
          className: typeof body.className === 'string' ? body.className : undefined,
          sectionName: typeof body.sectionName === 'string' ? body.sectionName : undefined,
          parentName: typeof body.parentName === 'string' ? body.parentName : undefined,
          parentPhone: typeof body.parentPhone === 'string' ? body.parentPhone : undefined,
          parentEmail: typeof body.parentEmail === 'string' ? body.parentEmail : undefined,
          emergencyPhone: typeof body.emergencyPhone === 'string' ? body.emergencyPhone : undefined,
          address: typeof body.address === 'string' ? body.address : undefined,
          status: body.status as 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'ALUMNI' | undefined,
          totalFeePaise:
            body.totalFeePaise !== undefined ? Number(body.totalFeePaise) : undefined,
          discountPaise:
            body.discountPaise !== undefined ? Number(body.discountPaise) : undefined,
          discountRuleId:
            body.discountRuleId === null || typeof body.discountRuleId === 'string'
              ? body.discountRuleId
              : undefined,
        },
      })
    );

    return NextResponse.json({ student: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update student.' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: studentId } = await context.params;
  const authRes = await requireTenantApiContext(req, {
    allowedRoles: ADMIN_ROLES,
  });
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;

  try {
    const outcome = await withTenantTransaction(ctx, async (client) => {
      const stuRes = await client.query(
        `SELECT id, admission_number, first_name, last_name, portal_user_id
         FROM students WHERE institution_id = $1 AND id = $2 FOR UPDATE`,
        [ctx.institutionId, studentId]
      );
      const stu = stuRes.rows[0];
      if (!stu) {
        return { ok: false as const, status: 404, error: 'Student not found.' };
      }

      const payCheck = await client.query(
        `SELECT COUNT(*)::INT AS cnt FROM payments WHERE institution_id = $1 AND student_id = $2`,
        [ctx.institutionId, studentId]
      );
      const payCount = Number(payCheck.rows[0]?.cnt || 0);
      if (payCount > 0) {
        return {
          ok: false as const,
          status: 409,
          error: `Cannot delete ${stu.first_name} ${stu.last_name}: ${payCount} fee payment record(s) exist. Set Status to INACTIVE or TRANSFERRED instead to preserve financial audit history.`,
        };
      }

      await client.query(`DELETE FROM students WHERE institution_id = $1 AND id = $2`, [
        ctx.institutionId,
        studentId,
      ]);

      await client.query(
        `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
         VALUES ($1, $2, 'STUDENT_DELETED', 'students', $3, $4::JSONB)`,
        [
          ctx.institutionId,
          ctx.userId,
          studentId,
          JSON.stringify({ admissionNumber: stu.admission_number }),
        ]
      );

      return {
        ok: true as const,
        portalUserId: stu.portal_user_id ? String(stu.portal_user_id) : null,
      };
    });

    if (!outcome.ok) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    if (outcome.portalUserId) {
      await getOwnerPool()
        .query(`DELETE FROM "user" WHERE "id" = $1`, [outcome.portalUserId])
        .catch(() => {});
    }

    return NextResponse.json({ ok: true, deletedId: studentId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete student.' },
      { status: 400 }
    );
  }
}

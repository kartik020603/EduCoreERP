import { NextRequest, NextResponse } from 'next/server';
import { requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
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

import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_ROLES, requireTenantApiContext } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { rolloverAcademicSession } from '@/lib/phase2/academicsService';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const authRes = await requireTenantApiContext(req, {
    requestedInstitutionId: (body.institutionId as string | undefined) ?? undefined,
    allowedRoles: ADMIN_ROLES,
  });
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const nextSession = String(body.nextSession || '').trim();
  if (!nextSession) {
    return NextResponse.json(
      { error: 'Please provide nextSession (e.g. 2027-2028).' },
      { status: 400 }
    );
  }

  try {
    const result = await withTenantTransaction(ctx, async (client) =>
      rolloverAcademicSession(client, {
        institutionId: ctx.institutionId,
        actorUserId: ctx.userId,
        nextSession,
      })
    );

    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Session rollover failed.' },
      { status: 400 }
    );
  }
}

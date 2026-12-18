import { NextRequest, NextResponse } from 'next/server';
import { FINANCE_ROLES, requireTenantApiContext } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { reverseFeePayment } from '@/lib/phase2/service';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const authRes = await requireTenantApiContext(req, {
    requestedInstitutionId: (body.institutionId as string | undefined) ?? undefined,
    allowedRoles: FINANCE_ROLES,
  });
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const paymentId = String(body.paymentId || '').trim();
  const idempotencyKey =
    (typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()) ||
    req.headers.get('x-idempotency-key')?.trim() ||
    `rev-${paymentId}`;

  if (!paymentId) {
    return NextResponse.json({ error: 'paymentId is required.' }, { status: 400 });
  }

  try {
    const res = await withTenantTransaction(ctx, async (client) =>
      reverseFeePayment(client, {
        institutionId: ctx.institutionId,
        paymentId,
        reversalType: body.reversalType === 'REFUND' ? 'REFUND' : 'REVERSAL',
        reason: String(body.reason || 'Accounts adjustment'),
        idempotencyKey,
        actorUserId: ctx.userId,
        actorName: ctx.fullName,
      })
    );

    return NextResponse.json(res, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Payment reversal failed.' },
      { status: 400 }
    );
  }
}

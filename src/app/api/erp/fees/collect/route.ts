import { NextRequest, NextResponse } from 'next/server';
import { FINANCE_ROLES, requireTenantApiContext } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { collectFeePayment } from '@/lib/phase2/service';
import { PaymentMode } from '@/types/erp.types';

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
  const studentId = String(body.studentId || '').trim();
  const idempotencyKey =
    (typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()) ||
    req.headers.get('x-idempotency-key')?.trim() ||
    '';

  if (!studentId || !idempotencyKey) {
    return NextResponse.json(
      { error: 'studentId and idempotencyKey are required for payment collection.' },
      { status: 400 }
    );
  }

  try {
    const result = await withTenantTransaction(ctx, async (client) => {
      const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1`, [
        ctx.institutionId,
      ]);
      const targetSession =
        (typeof body.sessionName === 'string' && body.sessionName.trim()) ||
        String(instRes.rows[0]?.academic_session || '2026-2027');

      return collectFeePayment(client, {
        institutionId: ctx.institutionId,
        sessionName: targetSession,
        studentId,
        amountPaise: Number(body.amountPaise),
        paymentMode: (body.paymentMode as PaymentMode) || 'CASH',
        idempotencyKey,
        transactionRef: typeof body.transactionRef === 'string' ? body.transactionRef : undefined,
        chequeNumber: typeof body.chequeNumber === 'string' ? body.chequeNumber : undefined,
        bankName: typeof body.bankName === 'string' ? body.bankName : undefined,
        collectedByUserId: ctx.userId,
        collectedByName:
          typeof body.collectedBy === 'string' && body.collectedBy.trim()
            ? body.collectedBy.trim()
            : ctx.fullName,
        headBreakdown: Array.isArray(body.headBreakdown)
          ? (body.headBreakdown as { headName: string; amountPaise: number }[])
          : undefined,
      });
    });

    return NextResponse.json(
      {
        idempotentReplay: result.idempotentReplay,
        transaction: result.transaction,
        student: result.student,
      },
      { status: result.idempotentReplay ? 200 : 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Payment collection failed.';
    const status = message.includes('exceeds') || message.includes('zero outstanding') ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

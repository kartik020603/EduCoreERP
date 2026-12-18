import { NextRequest, NextResponse } from 'next/server';
import { FINANCE_ROLES, requireTenantApiContext } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';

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
  const action = String(body.action || '');

  try {
    const result = await withTenantTransaction(ctx, async (client) => {
      const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1`, [
        ctx.institutionId,
      ]);
      const sessionName =
        (typeof body.sessionName === 'string' && body.sessionName.trim()) ||
        String(instRes.rows[0]?.academic_session || '2026-2027');

      if (action === 'CREATE_FEE_HEAD') {
        const amountPaise = Math.max(0, Math.round(Number(body.amountRupees || 0) * 100));
        const res = await client.query(
          `INSERT INTO fee_heads (institution_id, session_name, name, frequency, amount_paise, description)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
          [
            ctx.institutionId,
            sessionName,
            String(body.name || '').trim(),
            String(body.frequency || 'Annual'),
            amountPaise,
            String(body.description || '').trim(),
          ]
        );
        return { feeHead: res.rows[0] };
      }

      if (action === 'DELETE_FEE_HEAD') {
        await client.query(`DELETE FROM fee_heads WHERE institution_id = $1 AND id = $2`, [
          ctx.institutionId,
          String(body.id),
        ]);
        return { deleted: true };
      }

      if (action === 'CREATE_DISCOUNT_RULE') {
        const res = await client.query(
          `INSERT INTO discount_rules (institution_id, session_name, name, code, discount_type, value, description, applicable_to, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE) RETURNING *`,
          [
            ctx.institutionId,
            sessionName,
            String(body.name || '').trim(),
            String(body.code || '').trim().toUpperCase(),
            String(body.type || 'PERCENTAGE'),
            Math.max(0, Math.trunc(Number(body.value || 0))),
            String(body.description || '').trim(),
            String(body.applicableTo || 'ALL'),
          ]
        );
        return { discountRule: res.rows[0] };
      }

      if (action === 'DELETE_DISCOUNT_RULE') {
        await client.query(`DELETE FROM discount_rules WHERE institution_id = $1 AND id = $2`, [
          ctx.institutionId,
          String(body.id),
        ]);
        return { deleted: true };
      }

      throw new Error(`Unsupported fee action: ${action}`);
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Fee configuration error.' },
      { status: 400 }
    );
  }
}

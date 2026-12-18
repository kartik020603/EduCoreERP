import { NextRequest, NextResponse } from 'next/server';
import { requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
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
    allowedRoles: STAFF_ROLES,
  });
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const title = String(body.title || '').trim();
  const content = String(body.content || '').trim();

  if (!title || !content) {
    return NextResponse.json({ error: 'Title and content are required.' }, { status: 400 });
  }

  try {
    const notice = await withTenantTransaction(ctx, async (client) => {
      const res = await client.query(
        `INSERT INTO notices (institution_id, title, content, author_user_id, author_name, published_date, target, priority)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [
          ctx.institutionId,
          title,
          content,
          ctx.userId,
          `${ctx.fullName} (${ctx.roleCode.replace('_', ' ')})`,
          typeof body.date === 'string' && body.date ? body.date : new Date().toISOString().split('T')[0],
          String(body.target || 'ALL'),
          String(body.priority || 'NORMAL'),
        ]
      );
      return res.rows[0];
    });

    return NextResponse.json({ ok: true, notice }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to publish notice.' },
      { status: 400 }
    );
  }
}

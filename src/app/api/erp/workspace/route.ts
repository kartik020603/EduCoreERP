import { NextRequest, NextResponse } from 'next/server';
import { requireTenantApiContext } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { getWorkspaceData } from '@/lib/phase2/service';

export async function GET(req: NextRequest) {
  const authRes = await requireTenantApiContext(req);
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const sessionParam = req.nextUrl.searchParams.get('session');

  try {
    const workspace = await withTenantTransaction(ctx, async (client) =>
      getWorkspaceData(client, ctx.institutionId, sessionParam)
    );

    return NextResponse.json({
      workspace,
      roleCode: ctx.roleCode,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load workspace.' },
      { status: 500 }
    );
  }
}

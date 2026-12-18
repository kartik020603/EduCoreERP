import { NextRequest, NextResponse } from 'next/server';
import {
  resolveVerifiedTenantContext,
  withTenantTransaction,
} from '@/lib/tenant/context';

/**
 * Authenticated profile & tenant-scoped verification endpoint.
 * All tenant data queries run inside withTenantTransaction() under restricted educore_app RLS.
 */
export async function GET(req: NextRequest) {
  const requestedInstitutionId = req.nextUrl.searchParams.get('institutionId');

  const resolved = await resolveVerifiedTenantContext({
    headers: req.headers,
    requestedInstitutionId,
  });

  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }

  const { context } = resolved;

  const tenantData = await withTenantTransaction(context, async (client) => {
    const instRes = await client.query(
      `SELECT id, slug, name, institution_type, academic_session, is_active
       FROM institutions`
    );
    const settingsRes = await client.query(
      `SELECT institution_id, currency, currency_symbol, receipt_prefix, primary_color
       FROM institution_settings`
    );
    const profileRes = await client.query(
      `SELECT user_id, login_id, full_name, is_super_admin
       FROM user_profiles
       WHERE user_id = $1`,
      [context.userId]
    );

    return {
      profile: profileRes.rows[0] || null,
      visibleInstitutions: instRes.rows,
      visibleSettings: settingsRes.rows,
    };
  });

  return NextResponse.json({
    user: {
      id: context.userId,
      email: context.email,
      username: context.username,
      loginId: context.loginId,
      fullName: context.fullName,
      isSuperAdmin: context.isSuperAdmin,
      roleCode: context.roleCode,
      institutionId: context.institutionId,
      institutionSlug: context.institutionSlug,
      institutionName: context.institutionName,
      permissions: context.permissions,
    },
    memberships: context.memberships,
    rlsScopedPreview: tenantData,
  });
}

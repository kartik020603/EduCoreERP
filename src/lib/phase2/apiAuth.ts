import { NextRequest, NextResponse } from 'next/server';
import {
  resolveVerifiedTenantContext,
  VerifiedTenantContext,
} from '@/lib/tenant/context';

export const STAFF_ROLES = new Set([
  'SUPER_ADMIN',
  'INSTITUTION_ADMIN',
  'PRINCIPAL',
  'ACCOUNTANT',
  'TEACHER',
]);

export const FINANCE_ROLES = new Set([
  'SUPER_ADMIN',
  'INSTITUTION_ADMIN',
  'ACCOUNTANT',
  'PRINCIPAL',
]);

export const ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'INSTITUTION_ADMIN',
  'PRINCIPAL',
]);

export async function requireTenantApiContext(
  req: NextRequest,
  options?: {
    requestedInstitutionId?: string | null;
    allowedRoles?: Set<string>;
  }
): Promise<
  | { ok: true; ctx: VerifiedTenantContext & { institutionId: string } }
  | { ok: false; response: NextResponse }
> {
  const requestedId =
    options?.requestedInstitutionId ??
    req.nextUrl.searchParams.get('institutionId') ??
    req.headers.get('x-institution-id');

  const res = await resolveVerifiedTenantContext({
    headers: req.headers,
    requestedInstitutionId: requestedId,
  });

  if (!res.ok) {
    return {
      ok: false,
      response: NextResponse.json({ error: res.error }, { status: res.status }),
    };
  }

  if (!res.context.institutionId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'No institution context active for this request.' },
        { status: 400 }
      ),
    };
  }

  if (options?.allowedRoles && !options.allowedRoles.has(res.context.roleCode)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Forbidden: Role ${res.context.roleCode} is not permitted for this operation.` },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      ...res.context,
      institutionId: res.context.institutionId,
    },
  };
}

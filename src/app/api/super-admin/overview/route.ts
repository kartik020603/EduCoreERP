import { NextRequest, NextResponse } from 'next/server';
import { resolveVerifiedTenantContext, withTenantTransaction } from '@/lib/tenant/context';
import { getOwnerPool } from '@/lib/db/pool';

export async function GET(req: NextRequest) {
  const authRes = await resolveVerifiedTenantContext({ headers: req.headers });
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }

  if (!authRes.context.isSuperAdmin) {
    return NextResponse.json(
      { error: 'Forbidden: Super Admin access required.' },
      { status: 403 }
    );
  }

  const ctx = authRes.context;

  try {
    const overview = await withTenantTransaction(
      { institutionId: null, userId: ctx.userId, isSuperAdmin: true },
      async (client) => {
        const [instsRes, subsRes, leadsRes, auditsRes, plansRes, countsRes] = await Promise.all([
          client.query(
            `SELECT i.*, s.primary_color, s.currency_symbol,
                    sub.status AS sub_status, sub.current_period_end,
                    sp.name AS plan_name, sp.price_monthly_paise, sp.student_limit
             FROM institutions i
             LEFT JOIN institution_settings s ON s.institution_id = i.id
             LEFT JOIN LATERAL (
               SELECT plan_id, status, current_period_end
               FROM institution_subscriptions
               WHERE institution_id = i.id
               ORDER BY current_period_end DESC
               LIMIT 1
             ) sub ON TRUE
             LEFT JOIN subscription_plans sp ON sp.id = sub.plan_id
             ORDER BY i.created_at DESC`
          ),
          client.query(
            `SELECT p.*, i.name AS institution_name
             FROM saas_subscription_payments p
             JOIN institutions i ON i.id = p.institution_id
             ORDER BY p.paid_on DESC, p.created_at DESC LIMIT 200`
          ),
          client.query(
            `SELECT * FROM demo_requests ORDER BY created_at DESC LIMIT 200`
          ),
          client.query(
            `SELECT a.*, i.name AS institution_name
             FROM audit_logs a
             LEFT JOIN institutions i ON i.id = a.institution_id
             ORDER BY a.created_at DESC LIMIT 100`
          ),
          client.query(`SELECT * FROM subscription_plans WHERE is_active = TRUE ORDER BY price_monthly_paise ASC`),
          client.query(
            `SELECT i.id AS institution_id,
                    (SELECT COUNT(*)::INT FROM students st WHERE st.institution_id = i.id AND st.session_name = i.academic_session) AS student_count,
                    (SELECT COUNT(*)::INT FROM teachers tc WHERE tc.institution_id = i.id AND tc.session_name = i.academic_session) AS staff_count
             FROM institutions i`
          ),
        ]);

        const countsMap = new Map<string, { studentCount: number; staffCount: number }>();
        for (const row of countsRes.rows) {
          countsMap.set(String(row.institution_id), {
            studentCount: Number(row.student_count || 0),
            staffCount: Number(row.staff_count || 0),
          });
        }

        const institutions = instsRes.rows.map((r) => {
          const c = countsMap.get(String(r.id)) || { studentCount: 0, staffCount: 0 };
          return {
            id: String(r.id),
            slug: String(r.slug),
            name: String(r.name),
            legalName: r.legal_name ? String(r.legal_name) : undefined,
            type: r.institution_type,
            affiliationBoard: r.affiliation_board ? String(r.affiliation_board) : undefined,
            registrationNumber: r.registration_number ? String(r.registration_number) : undefined,
            contactEmail: String(r.contact_email),
            contactPhone: String(r.contact_phone),
            address: {
              line1: String(r.address_line1),
              city: String(r.city),
              state: String(r.state),
              postalCode: String(r.postal_code),
            },
            branding: {
              primaryColor: String(r.primary_color || '#1e40af'),
              currencySymbol: String(r.currency_symbol || '₹'),
            },
            stats: {
              totalStudents: c.studentCount,
              activeStudents: c.studentCount,
              totalStaff: c.staffCount,
              todayCollectionPaise: 0,
              monthCollectionPaise: 0,
              outstandingDuesPaise: 0,
              attendanceTodayPercent: 0,
            },
            subscription: {
              planName: String(r.plan_name || 'Professional'),
              priceMonthlyPaise: Number(r.price_monthly_paise || 199900),
              studentLimit: Number(r.student_limit || 2000),
              status: String(r.sub_status || 'ACTIVE'),
              expiresAt: r.current_period_end
                ? new Date(String(r.current_period_end)).toISOString().split('T')[0]
                : '2027-04-01',
            },
            academicSession: String(r.academic_session || '2026-2027'),
            isActive: Boolean(r.is_active),
          };
        });

        const payments = subsRes.rows.map((p) => ({
          id: String(p.id),
          invoiceNumber: String(p.invoice_number),
          institutionId: String(p.institution_id),
          institutionName: String(p.institution_name),
          planName: String(p.plan_name),
          billingCycle: String(p.billing_cycle),
          amountPaise: Number(p.amount_paise),
          paymentMode: String(p.payment_mode),
          transactionRef: p.transaction_ref ? String(p.transaction_ref) : undefined,
          paidOn: new Date(String(p.paid_on)).toISOString().split('T')[0],
          extendedUntil: new Date(String(p.extended_until)).toISOString().split('T')[0],
          recordedBy: 'Platform Owner',
          notes: p.notes ? String(p.notes) : undefined,
        }));

        const leads = leadsRes.rows.map((l) => ({
          id: String(l.id),
          institutionName: String(l.institution_name),
          phone: String(l.phone),
          institutionType: String(l.institution_type),
          email: l.email ? String(l.email) : undefined,
          submittedAt: new Date(String(l.created_at)).toISOString().split('T')[0],
          status: String(l.status),
        }));

        const auditLogs = auditsRes.rows.map((a) => ({
          id: String(a.id),
          institutionId: a.institution_id ? String(a.institution_id) : null,
          institutionName: a.institution_name ? String(a.institution_name) : 'Platform',
          action: String(a.action),
          entityName: String(a.entity_name),
          entityId: String(a.entity_id),
          details: a.details || {},
          createdAt: new Date(String(a.created_at)).toISOString(),
        }));

        return {
          institutions,
          payments,
          leads,
          auditLogs,
          plans: plansRes.rows,
        };
      }
    );

    // Check if an institution's credential user listing is requested
    const instIdForUsers = req.nextUrl.searchParams.get('usersForInstitutionId');
    let users: Record<string, unknown>[] = [];
    if (instIdForUsers) {
      const ownerPool = getOwnerPool();
      const uRes = await ownerPool.query(
        `SELECT m.user_id AS id, u."email", u."username", up.login_id, up.full_name, m.role_code AS role, m.institution_id, i.slug AS institution_slug, m.is_active
         FROM institution_memberships m
         JOIN "user" u ON u."id" = m.user_id
         JOIN user_profiles up ON up.user_id = u."id"
         JOIN institutions i ON i.id = m.institution_id
         WHERE m.institution_id = $1 AND m.role_code <> 'STUDENT'
         ORDER BY m.created_at ASC`,
        [instIdForUsers]
      );
      users = uRes.rows.map((r) => ({
        id: String(r.id),
        loginId: r.login_id ? String(r.login_id) : String(r.username || ''),
        email: String(r.email),
        fullName: String(r.full_name),
        role: String(r.role),
        institutionId: String(r.institution_id),
        institutionSlug: String(r.institution_slug),
        isActive: Boolean(r.is_active),
      }));
    }

    return NextResponse.json({ ...overview, users });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load Super Admin overview.' },
      { status: 500 }
    );
  }
}

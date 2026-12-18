import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { hashPassword } from 'better-auth/crypto';
import { resolveVerifiedTenantContext } from '@/lib/tenant/context';
import { getOwnerPool } from '@/lib/db/pool';

async function requireSuperAdmin(req: NextRequest) {
  const authRes = await resolveVerifiedTenantContext({ headers: req.headers });
  if (!authRes.ok) {
    return { ok: false as const, response: NextResponse.json({ error: authRes.error }, { status: authRes.status }) };
  }
  if (!authRes.context.isSuperAdmin) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: 'Forbidden: Super Admin privilege required.' }, { status: 403 }),
    };
  }
  return { ok: true as const, ctx: authRes.context };
}

/**
 * POST /api/super-admin/institutions
 * Provisions a brand-new clean institution + subscription + Better Auth scrypt admin account.
 */
export async function POST(req: NextRequest) {
  const gate = await requireSuperAdmin(req);
  if (!gate.ok) return gate.response;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const name = String(body.name || '').trim();
  const slug = String(body.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  const type = String(body.type || 'SCHOOL');
  const email = String(body.contactEmail || '').trim().toLowerCase();
  const phone = String(body.contactPhone || '+91 98000 00000').trim();
  const city = String(body.city || 'India').trim();
  const state = String(body.state || 'Uttar Pradesh').trim();
  const planName = String(body.planName || 'Professional');
  const studentLimit = Math.max(10, Math.trunc(Number(body.studentLimit || 2000)));
  const adminName = String(body.adminName || `${name} Admin`).trim();
  const adminLoginId = String(body.adminLoginId || '').trim().toUpperCase();
  const adminPassword = String(body.adminPassword || '');
  const initialPaymentPaise = Math.max(0, Math.trunc(Number(body.initialPaymentPaise || 0)));

  if (!name || !slug || !email || !adminLoginId || adminPassword.length < 6) {
    return NextResponse.json(
      { error: 'Name, slug, email, admin Login ID, and password (min 6 chars) are required.' },
      { status: 400 }
    );
  }

  const pool = getOwnerPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const prefix = slug.slice(0, 4).toUpperCase();
    const instRes = await client.query(
      `INSERT INTO institutions (
         slug, name, legal_name, institution_type, contact_email, contact_phone,
         address_line1, city, state, postal_code, academic_session, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'Main Campus', $7, $8, '201301', '2026-2027', TRUE)
       RETURNING *`,
      [slug, name, name, type, email, phone, city, state]
    );
    const inst = instRes.rows[0];

    await client.query(
      `INSERT INTO institution_settings (institution_id, receipt_prefix, admission_number_prefix)
       VALUES ($1, $2, $2)`,
      [inst.id, prefix]
    );

    await client.query(
      `INSERT INTO academic_sessions (institution_id, session_name, is_current)
       VALUES ($1, '2026-2027', TRUE)`,
      [inst.id]
    );

    const planRes = await client.query(`SELECT id, price_monthly_paise FROM subscription_plans WHERE name = $1 LIMIT 1`, [
      planName,
    ]);
    const planId = planRes.rows[0]?.id;
    const subRes = await client.query(
      `INSERT INTO institution_subscriptions (institution_id, plan_id, billing_cycle, current_period_start, current_period_end, status)
       VALUES ($1, $2, 'ANNUAL', CURRENT_DATE, CURRENT_DATE + INTERVAL '365 days', 'ACTIVE')
       RETURNING *`,
      [inst.id, planId]
    );

    // Create Better Auth Admin Account with scrypt hash
    const userId = `u_${crypto.randomUUID().replace(/-/g, '')}`;
    const username = adminLoginId.toLowerCase();
    const passwordHash = await hashPassword(adminPassword);

    await client.query(
      `INSERT INTO "user" ("id", "name", "email", "emailVerified", "username", "displayUsername")
       VALUES ($1, $2, $3, TRUE, $4, $5)`,
      [userId, adminName, email, username, adminLoginId]
    );
    await client.query(
      `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password", "updatedAt")
       VALUES ($1, $2, 'credential', $3, $4, CURRENT_TIMESTAMP)`,
      [`acct_${crypto.randomUUID().replace(/-/g, '')}`, userId, userId, passwordHash]
    );
    await client.query(
      `INSERT INTO user_profiles (user_id, login_id, full_name, default_institution_id, is_super_admin, is_active)
       VALUES ($1, $2, $3, $4, FALSE, TRUE)`,
      [userId, adminLoginId, adminName, inst.id]
    );

    const roleRes = await client.query(`SELECT id FROM roles WHERE institution_id IS NULL AND code = 'INSTITUTION_ADMIN' LIMIT 1`);
    await client.query(
      `INSERT INTO institution_memberships (institution_id, user_id, role_id, role_code, is_active)
       VALUES ($1, $2, $3, 'INSTITUTION_ADMIN', TRUE)`,
      [inst.id, userId, roleRes.rows[0].id]
    );

    if (initialPaymentPaise > 0) {
      await client.query(
        `INSERT INTO saas_subscription_payments (
           invoice_number, institution_id, subscription_id, plan_name, billing_cycle,
           amount_paise, payment_mode, extended_until, recorded_by_user_id, idempotency_key, notes
         )
         VALUES ($1, $2, $3, $4, 'ANNUAL', $5, 'UPI', CURRENT_DATE + INTERVAL '365 days', $6, $7, 'Initial onboarding subscription payment')`,
        [
          `SAAS-${prefix}-${Date.now().toString().slice(-5)}`,
          inst.id,
          subRes.rows[0].id,
          planName,
          initialPaymentPaise,
          gate.ctx.userId,
          `saas-init-${inst.id}`,
        ]
      );
    }

    await client.query(
      `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
       VALUES ($1, $2, 'INSTITUTION_PROVISIONED', 'institutions', $3, $4::JSONB)`,
      [inst.id, gate.ctx.userId, String(inst.id), JSON.stringify({ slug, planName, studentLimit })]
    );

    await client.query('COMMIT');
    return NextResponse.json({ ok: true, institution: inst }, { status: 201 });
  } catch (err) {
    await client.query('ROLLBACK');
    const msg = err instanceof Error ? err.message : 'Provisioning failed.';
    return NextResponse.json({ error: msg }, { status: msg.includes('duplicate') ? 409 : 400 });
  } finally {
    client.release();
  }
}

export async function PATCH(req: NextRequest) {
  const gate = await requireSuperAdmin(req);
  if (!gate.ok) return gate.response;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const action = String(body.action || '');
  const pool = getOwnerPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (action === 'TOGGLE_STATUS') {
      const instId = String(body.institutionId || '');
      const upd = await client.query(
        `UPDATE institutions SET is_active = NOT is_active, updated_at = NOW() WHERE id = $1 RETURNING id, is_active`,
        [instId]
      );
      await client.query(
        `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
         VALUES ($1, $2, 'INSTITUTION_STATUS_TOGGLED', 'institutions', $3, $4::JSONB)`,
        [instId, gate.ctx.userId, instId, JSON.stringify({ isActive: upd.rows[0]?.is_active })]
      );
      await client.query('COMMIT');
      return NextResponse.json({ ok: true, institution: upd.rows[0] });
    }

    if (action === 'UPDATE_SUBSCRIPTION') {
      const instId = String(body.institutionId || '');
      const planName = String(body.planName || 'Professional');
      const status = String(body.status || 'ACTIVE');
      const expiresAt = String(body.expiresAt || '2027-04-01');
      const planRes = await client.query(`SELECT id FROM subscription_plans WHERE name = $1 LIMIT 1`, [planName]);
      if (planRes.rows[0]) {
        await client.query(
          `UPDATE institution_subscriptions
           SET plan_id = $1, status = $2, current_period_end = $3, updated_at = NOW()
           WHERE institution_id = $4`,
          [planRes.rows[0].id, status, expiresAt, instId]
        );
      }
      await client.query(`UPDATE institutions SET is_active = $1, updated_at = NOW() WHERE id = $2`, [
        status !== 'EXPIRED',
        instId,
      ]);
      await client.query(
        `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
         VALUES ($1, $2, 'SUBSCRIPTION_UPDATED', 'institution_subscriptions', $3, $4::JSONB)`,
        [instId, gate.ctx.userId, instId, JSON.stringify({ planName, status, expiresAt })]
      );
      await client.query('COMMIT');
      return NextResponse.json({ ok: true });
    }

    if (action === 'RENEW_SUBSCRIPTION') {
      const instId = String(body.institutionId || '');
      const planName = String(body.planName || 'Professional');
      const billingCycle = String(body.billingCycle || 'ANNUAL');
      const amountPaise = Math.max(1, Math.trunc(Number(body.amountPaise || 0)));
      const paymentMode = String(body.paymentMode || 'UPI');
      const idempotencyKey = String(body.idempotencyKey || `saas-ren-${instId}-${Date.now()}`);

      const months =
        billingCycle === 'ANNUAL' ? 12 : billingCycle === 'HALF_YEARLY' ? 6 : billingCycle === 'QUARTERLY' ? 3 : 1;

      const planRes = await client.query(`SELECT id FROM subscription_plans WHERE name = $1 LIMIT 1`, [planName]);
      const subUpd = await client.query(
        `UPDATE institution_subscriptions
         SET plan_id = COALESCE($1, plan_id),
             billing_cycle = $2,
             status = 'ACTIVE',
             current_period_end = GREATEST(current_period_end, CURRENT_DATE) + ($3 || ' months')::INTERVAL,
             updated_at = NOW()
         WHERE institution_id = $4
         RETURNING id, current_period_end`,
        [planRes.rows[0]?.id || null, billingCycle, String(months), instId]
      );
      await client.query(`UPDATE institutions SET is_active = TRUE, updated_at = NOW() WHERE id = $1`, [instId]);

      const invoiceNumber = `SAAS-INV-${Date.now().toString().slice(-6)}`;
      const extendedUntil = subUpd.rows[0]?.current_period_end || new Date().toISOString().split('T')[0];

      const payRes = await client.query(
        `INSERT INTO saas_subscription_payments (
           invoice_number, institution_id, subscription_id, plan_name, billing_cycle,
           amount_paise, payment_mode, transaction_ref, extended_until, recorded_by_user_id, idempotency_key, notes
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (idempotency_key) DO NOTHING
         RETURNING *`,
        [
          invoiceNumber,
          instId,
          subUpd.rows[0]?.id || null,
          planName,
          billingCycle,
          amountPaise,
          paymentMode,
          typeof body.transactionRef === 'string' ? body.transactionRef : null,
          extendedUntil,
          gate.ctx.userId,
          idempotencyKey,
          typeof body.notes === 'string' ? body.notes : null,
        ]
      );

      await client.query(
        `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
         VALUES ($1, $2, 'SAAS_SUBSCRIPTION_RENEWED', 'saas_subscription_payments', $3, $4::JSONB)`,
        [instId, gate.ctx.userId, invoiceNumber, JSON.stringify({ planName, billingCycle, amountPaise })]
      );
      await client.query('COMMIT');
      return NextResponse.json({ ok: true, payment: payRes.rows[0] || null });
    }

    if (action === 'UPDATE_DEMO_STATUS') {
      await client.query(`UPDATE demo_requests SET status = $1 WHERE id = $2`, [
        String(body.status || 'NEW'),
        String(body.leadId || ''),
      ]);
      await client.query('COMMIT');
      return NextResponse.json({ ok: true });
    }

    if (action === 'CREATE_CREDENTIAL') {
      const instId = String(body.institutionId || '');
      const fullName = String(body.fullName || '').trim();
      const loginId = String(body.loginId || '').trim().toUpperCase();
      const email = String(body.email || '').trim().toLowerCase();
      const plainPass = String(body.password || '');
      const roleCode = String(body.role || 'INSTITUTION_ADMIN');
      if (!fullName || !loginId || !email || plainPass.length < 6) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'All fields + min 6 char password required.' }, { status: 400 });
      }
      const userId = `u_${crypto.randomUUID().replace(/-/g, '')}`;
      const hash = await hashPassword(plainPass);
      await client.query(
        `INSERT INTO "user" ("id", "name", "email", "emailVerified", "username", "displayUsername")
         VALUES ($1, $2, $3, TRUE, $4, $5)`,
        [userId, fullName, email, loginId.toLowerCase(), loginId]
      );
      await client.query(
        `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password", "updatedAt")
         VALUES ($1, $2, 'credential', $3, $4, CURRENT_TIMESTAMP)`,
        [`acct_${crypto.randomUUID().replace(/-/g, '')}`, userId, userId, hash]
      );
      await client.query(
        `INSERT INTO user_profiles (user_id, login_id, full_name, default_institution_id, is_super_admin, is_active)
         VALUES ($1, $2, $3, $4, FALSE, TRUE)`,
        [userId, loginId, fullName, instId]
      );
      const roleRes = await client.query(`SELECT id FROM roles WHERE institution_id IS NULL AND code = $1 LIMIT 1`, [
        roleCode,
      ]);
      await client.query(
        `INSERT INTO institution_memberships (institution_id, user_id, role_id, role_code, is_active)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [instId, userId, roleRes.rows[0].id, roleCode]
      );
      await client.query('COMMIT');
      return NextResponse.json({ ok: true });
    }

    if (action === 'RESET_CREDENTIAL') {
      const userId = String(body.userId || '');
      const loginId = String(body.loginId || '').trim().toUpperCase();
      const plainPass = String(body.password || '');
      if (loginId) {
        await client.query(
          `UPDATE "user" SET "username" = $1, "displayUsername" = $2, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $3`,
          [loginId.toLowerCase(), loginId, userId]
        );
        await client.query(`UPDATE user_profiles SET login_id = $1, updated_at = NOW() WHERE user_id = $2`, [
          loginId,
          userId,
        ]);
      }
      if (plainPass) {
        if (plainPass.length < 6) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });
        }
        const hash = await hashPassword(plainPass);
        await client.query(
          `UPDATE "account" SET "password" = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE "userId" = $2 AND "providerId" = 'credential'`,
          [hash, userId]
        );
      }
      await client.query('COMMIT');
      return NextResponse.json({ ok: true });
    }

    await client.query('ROLLBACK');
    return NextResponse.json({ error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (err) {
    await client.query('ROLLBACK');
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Super Admin update failed.' },
      { status: 400 }
    );
  } finally {
    client.release();
  }
}

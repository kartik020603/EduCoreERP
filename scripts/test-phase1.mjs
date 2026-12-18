import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

const KIMT_ID = '11111111-1111-1111-1111-111111111111';
const DPC_ID = '22222222-2222-2222-2222-222222222222';
const DEV_PASS = process.env.DEV_SEED_PASSWORD || 'EduCoreDev@2026';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const map = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    map[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  return map;
}

function normalizePgUrl(rawUrl) {
  const u = new URL(rawUrl);
  if (u.searchParams.get('sslmode') === 'require' && !u.searchParams.get('uselibpqcompat')) {
    u.searchParams.set('sslmode', 'verify-full');
  }
  return u.toString();
}

function extractCookies(res) {
  if (typeof res.headers.getSetCookie === 'function') {
    return res.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  }
  const raw = res.headers.get('set-cookie');
  return raw ? raw.split(',')[0].split(';')[0] : '';
}

async function main() {
  const fileEnv = loadEnvFile(path.join(process.cwd(), '.env.local'));
  const ownerUrl = normalizePgUrl(process.env.DATABASE_URL_UNPOOLED || fileEnv.DATABASE_URL_UNPOOLED);
  const appUrl = normalizePgUrl(process.env.DATABASE_APP_URL || fileEnv.DATABASE_APP_URL);
  const baseUrl = process.env.TEST_BASE_URL || 'http://localhost:3000';

  const ownerPool = new Pool({ connectionString: ownerUrl, max: 3 });
  const appPool = new Pool({ connectionString: appUrl, max: 3 });

  console.log('================================================================');
  console.log(' EduCore ERP Phase 1 — Neon + Better Auth + RLS Verification');
  console.log('================================================================\n');

  try {
    // [1] Password Hashing Verification
    console.log('[TEST 1] Verifying Better Auth scrypt password hashes (zero plaintext)...');
    const acctRes = await ownerPool.query(
      `SELECT u.email, a.password FROM "user" u JOIN "account" a ON a."userId" = u."id" WHERE a."providerId" = 'credential'`
    );
    assert.ok(acctRes.rows.length >= 5, 'Expected seeded credential accounts');
    for (const row of acctRes.rows) {
      assert.ok(row.password && row.password.includes(':'), `Expected scrypt hash format for ${row.email}`);
      assert.notEqual(row.password, DEV_PASS, 'Plaintext password must NEVER be stored');
      assert.ok(row.password.length > 60, `Hash too short for ${row.email}`);
    }
    console.log(`✓ Verified ${acctRes.rows.length} credential records use non-plaintext scrypt hashes.`);

    // [2] Restricted Role & FORCE RLS Catalog Check
    console.log('\n[TEST 2] Verifying restricted educore_app DB role & FORCE ROW LEVEL SECURITY...');
    const roleInfo = await appPool.query(
      `SELECT current_user, r.rolsuper, r.rolbypassrls
       FROM pg_roles r WHERE r.rolname = current_user`
    );
    assert.equal(roleInfo.rows[0].current_user, 'educore_app');
    assert.equal(roleInfo.rows[0].rolsuper, false);
    assert.equal(roleInfo.rows[0].rolbypassrls, false);

    const rlsCatalog = await ownerPool.query(
      `SELECT relname, relrowsecurity, relforcerowsecurity
       FROM pg_class
       WHERE relnamespace = 'public'::regnamespace
         AND relname IN ('institutions','institution_settings','user_profiles','institution_memberships','institution_subscriptions','saas_subscription_payments','audit_logs')`
    );
    for (const tbl of rlsCatalog.rows) {
      assert.equal(tbl.relrowsecurity, true, `${tbl.relname} must enable RLS`);
      assert.equal(tbl.relforcerowsecurity, true, `${tbl.relname} must FORCE RLS`);
    }

    // Confirm educore_app cannot escalate privileges
    let escalated = false;
    try {
      await appPool.query('SET ROLE neondb_owner');
      escalated = true;
    } catch {
      escalated = false;
    }
    assert.equal(escalated, false, 'educore_app must not be able to escalate to owner role');

    // Confirm unset tenant context returns 0 rows
    const zeroRowsRes = await appPool.query('SELECT * FROM institution_settings');
    assert.equal(zeroRowsRes.rows.length, 0, 'Unscoped query without tenant context must return 0 rows');
    console.log('✓ Restricted role privileges, FORCE RLS on all 7 tenant tables, and zero-row default verified.');

    // [3] PostgreSQL Cross-Tenant RLS Isolation Test
    console.log('\n[TEST 3] Verifying transaction-local PostgreSQL RLS isolation...');
    const client = await appPool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `SELECT set_config('app.current_institution_id', $1, TRUE),
                set_config('app.current_user_id', 'u_kimt_admin', TRUE),
                set_config('app.is_super_admin', 'false', TRUE)`,
        [KIMT_ID]
      );

      // Query WITHOUT WHERE clause — RLS kernel must filter strictly to KIMT
      const kimtVisible = await client.query('SELECT institution_id, receipt_prefix FROM institution_settings');
      assert.equal(kimtVisible.rows.length, 1, 'KIMT context must see only 1 institution_settings row');
      assert.equal(kimtVisible.rows[0].institution_id, KIMT_ID);
      assert.equal(kimtVisible.rows[0].receipt_prefix, 'KIMT');

      // Cross-tenant INSERT attempt into DPC must fail with RLS 42501
      let crossInsertBlocked = false;
      try {
        await client.query(
          `INSERT INTO saas_subscription_payments
             (invoice_number, institution_id, plan_name, billing_cycle, amount_paise, payment_mode, extended_until, idempotency_key)
           VALUES ('INV-HACK-1', $1, 'Enterprise', 'ANNUAL', 1000, 'UPI', CURRENT_DATE + 30, 'idem-hack-1')`,
          [DPC_ID]
        );
      } catch (err) {
        if (err.code === '42501') crossInsertBlocked = true;
      }
      assert.equal(crossInsertBlocked, true, 'Cross-tenant INSERT under KIMT context must fail with SQLSTATE 42501');
      await client.query('ROLLBACK');

      // Now verify DPC transaction sees only DPC
      await client.query('BEGIN');
      await client.query(
        `SELECT set_config('app.current_institution_id', $1, TRUE),
                set_config('app.current_user_id', 'u_dpc_admin', TRUE),
                set_config('app.is_super_admin', 'false', TRUE)`,
        [DPC_ID]
      );
      const dpcInsts = await client.query('SELECT id, slug FROM institutions');
      assert.equal(dpcInsts.rows.length, 1);
      assert.equal(dpcInsts.rows[0].slug, 'dpc');
      await client.query('COMMIT');
    } finally {
      client.release();
    }
    console.log('✓ Cross-tenant SELECT isolation & SQLSTATE 42501 write protection verified under educore_app.');

    // [4] Live HTTP Better Auth + Server Tenant Context Verification
    console.log(`\n[TEST 4] Verifying live HTTP Better Auth & tenant API endpoints at ${baseUrl}...`);
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200, '/api/health must return 200 OK');
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'healthy');
    assert.equal(healthJson.role, 'educore_app');

    // Unauthenticated /api/me -> 401
    const unauthMe = await fetch(`${baseUrl}/api/me`);
    assert.equal(unauthMe.status, 401, 'Unauthenticated /api/me must return 401');

    // Bad password -> rejected (401)
    const badLogin = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ email: 'admin@kimt.edu.in', password: 'WrongPassword123' }),
    });
    assert.equal(badLogin.status, 401, 'Invalid password must return 401');

    // Valid KIMT Admin login via Better Auth username plugin
    const adminLogin = await fetch(`${baseUrl}/api/auth/sign-in/username`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ username: 'kimt-admin', password: DEV_PASS }),
    });
    assert.equal(adminLogin.status, 200, 'Valid KIMT Admin username login must succeed');
    const adminCookie = extractCookies(adminLogin);
    assert.ok(adminCookie.includes('better-auth.session_token'), 'Must issue HTTP-only Better Auth session cookie');

    // Verified /api/me returns KIMT context & only KIMT row under RLS
    const meRes = await fetch(`${baseUrl}/api/me`, {
      headers: { cookie: adminCookie },
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.user.institutionId, KIMT_ID);
    assert.equal(meJson.user.roleCode, 'INSTITUTION_ADMIN');
    assert.equal(meJson.rlsScopedPreview.visibleInstitutions.length, 1);
    assert.equal(meJson.rlsScopedPreview.visibleInstitutions[0].slug, 'kimt');

    // Cross-tenant tampering: KIMT Admin passes DPC's institutionId -> 403 Forbidden
    const tamperedRes = await fetch(`${baseUrl}/api/me?institutionId=${DPC_ID}`, {
      headers: { cookie: adminCookie },
    });
    assert.equal(tamperedRes.status, 403, 'Client-supplied cross-tenant institutionId must return 403 Forbidden');

    // Confirm blocked attempt was recorded in audit_logs
    const auditRes = await ownerPool.query(
      `SELECT action, entity_id FROM audit_logs WHERE institution_id = $1 AND action = 'CROSS_TENANT_ACCESS_BLOCKED' ORDER BY created_at DESC LIMIT 1`,
      [KIMT_ID]
    );
    assert.equal(auditRes.rows.length, 1, 'Blocked cross-tenant attempt must be audited');
    assert.equal(auditRes.rows[0].entity_id, DPC_ID);

    // Student Login: wrong institution (DPC) + KIMT student ID -> 401
    const wrongInstStu = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ institutionId: DPC_ID, studentUserId: 'ADM-2024-0042', password: DEV_PASS }),
    });
    assert.equal(wrongInstStu.status, 401, 'Cross-institution student login must be rejected');

    // Student Login: valid KIMT institution + student ID -> 200 + session
    const validStu = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ institutionId: KIMT_ID, studentUserId: 'ADM-2024-0042', password: DEV_PASS }),
    });
    assert.equal(validStu.status, 200, 'Institution-scoped student login must return 200');
    const stuCookie = extractCookies(validStu);
    const stuMeRes = await fetch(`${baseUrl}/api/me`, { headers: { cookie: stuCookie } });
    assert.equal(stuMeRes.status, 200);
    const stuMeJson = await stuMeRes.json();
    assert.equal(stuMeJson.user.roleCode, 'STUDENT');
    assert.equal(stuMeJson.user.institutionId, KIMT_ID);

    // Sign out revokes session
    const signOutRes = await fetch(`${baseUrl}/api/auth/sign-out`, {
      method: 'POST',
      headers: { cookie: stuCookie, 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({}),
    });
    assert.equal(signOutRes.status, 200, 'Sign out must succeed');
    const afterSignout = await fetch(`${baseUrl}/api/me`, { headers: { cookie: stuCookie } });
    assert.equal(afterSignout.status, 401, 'Signed-out session cookie must be rejected');

    console.log('✓ Live Better Auth login/logout, student scoping, 403 tampering block & audit logging verified.');
    console.log('\n================================================================');
    console.log(' ALL PHASE 1 AUTHENTICATION & RLS ISOLATION TESTS PASSED');
    console.log('================================================================');
  } finally {
    await ownerPool.end();
    await appPool.end();
  }
}

main().catch((err) => {
  console.error('\nPHASE 1 TEST FAILED:', err);
  process.exit(1);
});

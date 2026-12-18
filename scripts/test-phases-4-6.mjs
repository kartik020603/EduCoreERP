import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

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
  if (!rawUrl) return rawUrl;
  try {
    const u = new URL(rawUrl);
    if (u.searchParams.get('sslmode') === 'require' && !u.searchParams.get('uselibpqcompat')) {
      u.searchParams.set('sslmode', 'verify-full');
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

function extractCookies(response) {
  if (typeof response.headers.getSetCookie === 'function') {
    return response.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ');
  }
  return '';
}

const KIMT_ID = '11111111-1111-1111-1111-111111111111';
const KIMT_STU_1 = '11111111-5555-1111-1111-000000000001';

async function main() {
  const fileEnv = loadEnvFile(path.join(process.cwd(), '.env.local'));
  const ownerUrl = normalizePgUrl(process.env.DATABASE_URL_UNPOOLED || fileEnv.DATABASE_URL_UNPOOLED);
  const baseUrl = process.env.TEST_BASE_URL || 'http://localhost:3000';
  const DEV_PASS = process.env.DEV_SEED_PASSWORD || 'EduCoreDev@2026';

  assert.ok(ownerUrl, 'Missing DATABASE_URL_UNPOOLED');
  const ownerPool = new Pool({ connectionString: ownerUrl });
  const suffix = crypto.randomUUID().slice(0, 6);

  let createdInstId = null;
  let createdDemoId = null;

  console.log('================================================================');
  console.log(' EduCore ERP Phases 4–6 — R2 Storage, Super Admin & Hardening');
  console.log('================================================================');

  try {
    // [PHASE 4] Private R2 Document Metadata, Validation, Presign & RLS
    console.log('\n[TEST 1 - PHASE 4] Verifying student_documents FORCE RLS, validation & R2 presign...');
    const rlsRes = await ownerPool.query(
      `SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = 'student_documents'`
    );
    assert.equal(rlsRes.rows[0].relrowsecurity, true);
    assert.equal(rlsRes.rows[0].relforcerowsecurity, true);

    const adminLogin = await fetch(`${baseUrl}/api/auth/sign-in/username`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ username: 'kimt-admin', password: DEV_PASS }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = extractCookies(adminLogin);

    // Reject disallowed MIME type (.html / .exe)
    const badMimeRes = await fetch(`${baseUrl}/api/erp/documents/presign`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        studentId: KIMT_STU_1,
        category: 'ID_PROOF',
        fileName: 'exploit.html',
        mimeType: 'text/html',
        sizeBytes: 1024,
      }),
    });
    assert.equal(badMimeRes.status, 400, 'Unsafe MIME types must be rejected with 400');

    // Reject oversize payload (> 10 MB)
    const badSizeRes = await fetch(`${baseUrl}/api/erp/documents/presign`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        studentId: KIMT_STU_1,
        category: 'MARKSHEET',
        fileName: 'huge.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 25 * 1024 * 1024,
      }),
    });
    assert.equal(badSizeRes.status, 400, 'Files > 10 MB must be rejected with 400');

    // Check /api/erp/documents listing under RLS & check R2 config status
    const listDocsRes = await fetch(
      `${baseUrl}/api/erp/documents?institutionId=${KIMT_ID}&studentId=${KIMT_STU_1}`,
      { headers: { cookie: adminCookie } }
    );
    assert.equal(listDocsRes.status, 200);
    const listDocsJson = await listDocsRes.json();
    assert.ok(Array.isArray(listDocsJson.documents));

    const validPresignRes = await fetch(`${baseUrl}/api/erp/documents/presign`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie, origin: baseUrl },
      body: JSON.stringify({
        institutionId: KIMT_ID,
        studentId: KIMT_STU_1,
        category: 'ID_PROOF',
        fileName: 'aadhaar.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 204800,
      }),
    });
    if (listDocsJson.storageConfigured) {
      assert.equal(validPresignRes.status, 201);
    } else {
      assert.equal(validPresignRes.status, 503, 'When R2_* keys are not set, presign must fail safely with 503');
    }
    console.log(
      `✓ Phase 4 document RLS & MIME/size guard verified (Live R2 configured: ${listDocsJson.storageConfigured}).`
    );

    // [PHASE 5] Public Demo Leads + Super Admin RBAC, Onboarding & Audit Explorer
    console.log('\n[TEST 2 - PHASE 5] Verifying Demo Lead API, Super Admin RBAC (403) & Provisioning...');
    const demoRes = await fetch(`${baseUrl}/api/public/demo-requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        institutionName: `Test Academy ${suffix}`,
        phone: '+91 9876500001',
        institutionType: 'Coaching Institute',
      }),
    });
    assert.equal(demoRes.status, 201);
    const demoJson = await demoRes.json();
    createdDemoId = demoJson.demoRequest.id;

    // KIMT Admin must be blocked (403) from Super Admin control plane
    const nonSaRes = await fetch(`${baseUrl}/api/super-admin/overview`, {
      headers: { cookie: adminCookie },
    });
    assert.equal(nonSaRes.status, 403, 'Institution Admin must receive 403 on Super Admin endpoints');

    // Super Admin login & overview
    const saLogin = await fetch(`${baseUrl}/api/auth/sign-in/username`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ username: 'superadmin', password: DEV_PASS }),
    });
    assert.equal(saLogin.status, 200);
    const saCookie = extractCookies(saLogin);

    const saOverviewRes = await fetch(`${baseUrl}/api/super-admin/overview`, {
      headers: { cookie: saCookie },
    });
    assert.equal(saOverviewRes.status, 200);
    const saOverview = await saOverviewRes.json();
    assert.ok(saOverview.institutions.length >= 3);
    assert.ok(saOverview.auditLogs.length >= 1, 'Platform audit explorer must return immutable audit logs');

    // Provision a clean institution via Super Admin API
    const provSlug = `p5test-${suffix}`;
    const provRes = await fetch(`${baseUrl}/api/super-admin/institutions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: saCookie, origin: baseUrl },
      body: JSON.stringify({
        name: `Phase 5 Test College ${suffix}`,
        slug: provSlug,
        type: 'COLLEGE',
        contactEmail: `admin@${provSlug}.edu.in`,
        contactPhone: '+91 9811122233',
        city: 'Lucknow',
        planName: 'Professional',
        studentLimit: 1500,
        adminName: 'Test Principal',
        adminLoginId: `ADM-${suffix.toUpperCase()}`,
        adminPassword: 'StrongPass@2026',
        initialPaymentPaise: 199900,
      }),
    });
    assert.equal(provRes.status, 201, 'Super Admin onboarding must create clean institution & hashed login');
    const provJson = await provRes.json();
    createdInstId = provJson.institution.id;

    // Verify new admin login authenticates via Better Auth & has empty student workspace
    const newInstLogin = await fetch(`${baseUrl}/api/auth/sign-in/username`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: baseUrl },
      body: JSON.stringify({ username: `adm-${suffix}`, password: 'StrongPass@2026' }),
    });
    assert.equal(newInstLogin.status, 200, 'Newly provisioned college admin must authenticate');
    const newInstCookie = extractCookies(newInstLogin);
    const newWsRes = await fetch(`${baseUrl}/api/erp/workspace`, {
      headers: { cookie: newInstCookie },
    });
    assert.equal(newWsRes.status, 200);
    const newWs = await newWsRes.json();
    assert.equal(newWs.workspace.students.length, 0, 'Newly provisioned tenant must start clean (0 students)');
    assert.equal(newWs.workspace.teachers.length, 0, 'Newly provisioned tenant must start clean (0 teachers)');
    console.log('✓ Demo inquiry, Super Admin 403 RBAC, audit explorer & clean tenant onboarding verified.');

    // [PHASE 6] Production Hardening, Indexes & Secrets Audit
    console.log('\n[TEST 3 - PHASE 6] Verifying production indexes, Workers config & secret hygiene...');
    const idxRes = await ownerPool.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname LIKE 'idx_%'`
    );
    assert.ok(idxRes.rows.length >= 12, 'Multi-tenant query indexes must be present for Neon free-tier budget');
    assert.ok(fs.existsSync(path.join(process.cwd(), 'wrangler.jsonc')), 'wrangler.jsonc must exist');
    assert.ok(fs.existsSync(path.join(process.cwd(), 'Dockerfile')), 'Dockerfile must exist');
    const gitignore = fs.readFileSync(path.join(process.cwd(), '.gitignore'), 'utf8');
    assert.ok(gitignore.includes('.env.local'), '.env.local must be gitignored');
    console.log(`✓ Verified ${idxRes.rows.length} tenant performance indexes, Wrangler config, Dockerfile & secret hygiene.`);

    console.log('\n================================================================');
    console.log(' ALL PHASES 4, 5 & 6 VERIFICATION CHECKS PASSED');
    console.log('================================================================');
  } finally {
    if (createdDemoId) {
      await ownerPool.query(`DELETE FROM demo_requests WHERE id = $1`, [createdDemoId]).catch(() => {});
    }
    if (createdInstId) {
      // Clean up test user & institution cleanly
      const usersToClean = await ownerPool.query(
        `SELECT user_id FROM user_profiles WHERE default_institution_id = $1`,
        [createdInstId]
      );
      await ownerPool.query(`DELETE FROM institutions WHERE id = $1`, [createdInstId]).catch(() => {});
      for (const u of usersToClean.rows) {
        await ownerPool.query(`DELETE FROM "user" WHERE "id" = $1`, [u.user_id]).catch(() => {});
      }
    }
    await ownerPool.end();
  }
}

main().catch((err) => {
  console.error('\nPHASES 4-6 TEST FAILED:', err);
  process.exit(1);
});

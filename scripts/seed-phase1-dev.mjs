import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { hashPassword } from 'better-auth/crypto';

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

async function seedUser({
  pool,
  userId,
  loginId,
  username,
  email,
  fullName,
  phone,
  plainPassword,
  defaultInstitutionId,
  isSuperAdmin = false,
  membership,
}) {
  const passwordHash = await hashPassword(plainPassword);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO "user" ("id", "name", "email", "emailVerified", "username", "displayUsername")
       VALUES ($1, $2, $3, TRUE, $4, $5)
       ON CONFLICT ("email") DO UPDATE SET
         "name" = EXCLUDED."name",
         "username" = EXCLUDED."username",
         "displayUsername" = EXCLUDED."displayUsername",
         "updatedAt" = CURRENT_TIMESTAMP`,
      [userId, fullName, email.toLowerCase(), username.toLowerCase(), username]
    );

    const userRow = await client.query(`SELECT "id" FROM "user" WHERE "email" = $1`, [email.toLowerCase()]);
    const actualUserId = userRow.rows[0].id;

    // Replace/upsert Better Auth credential account with scrypt hash
    const existingAcct = await client.query(
      `SELECT "id" FROM "account" WHERE "userId" = $1 AND "providerId" = 'credential'`,
      [actualUserId]
    );
    if (existingAcct.rows.length > 0) {
      await client.query(
        `UPDATE "account" SET "password" = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $2`,
        [passwordHash, existingAcct.rows[0].id]
      );
    } else {
      await client.query(
        `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password", "updatedAt")
         VALUES ($1, $2, 'credential', $3, $4, CURRENT_TIMESTAMP)`,
        [`acct_${crypto.randomUUID().replace(/-/g, '')}`, actualUserId, actualUserId, passwordHash]
      );
    }

    await client.query(
      `INSERT INTO user_profiles (user_id, login_id, full_name, phone, default_institution_id, is_super_admin, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       ON CONFLICT (user_id) DO UPDATE SET
         login_id = EXCLUDED.login_id,
         full_name = EXCLUDED.full_name,
         phone = EXCLUDED.phone,
         default_institution_id = EXCLUDED.default_institution_id,
         is_super_admin = EXCLUDED.is_super_admin,
         is_active = TRUE,
         updated_at = NOW()`,
      [actualUserId, loginId, fullName, phone || null, defaultInstitutionId || null, isSuperAdmin]
    );

    if (membership) {
      const roleRes = await client.query(
        `SELECT id FROM roles WHERE institution_id IS NULL AND code = $1`,
        [membership.roleCode]
      );
      if (roleRes.rows.length > 0) {
        await client.query(
          `INSERT INTO institution_memberships (institution_id, user_id, role_id, role_code, portal_login_id, is_active)
           VALUES ($1, $2, $3, $4, $5, TRUE)
           ON CONFLICT (institution_id, user_id) DO UPDATE SET
             role_id = EXCLUDED.role_id,
             role_code = EXCLUDED.role_code,
             portal_login_id = EXCLUDED.portal_login_id,
             is_active = TRUE,
             updated_at = NOW()`,
          [
            membership.institutionId,
            actualUserId,
            roleRes.rows[0].id,
            membership.roleCode,
            membership.portalLoginId || null,
          ]
        );
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  const fileEnv = loadEnvFile(path.join(process.cwd(), '.env.local'));
  const neonBranch = process.env.NEON_BRANCH || fileEnv.NEON_BRANCH || '';

  if (process.env.NODE_ENV === 'production' || neonBranch === 'production') {
    throw new Error('Development seed refused on production branch/environment.');
  }

  const dbUrl = normalizePgUrl(process.env.DATABASE_URL_UNPOOLED || fileEnv.DATABASE_URL_UNPOOLED);
  if (!dbUrl) throw new Error('Missing DATABASE_URL_UNPOOLED');

  const pool = new Pool({ connectionString: dbUrl, max: 3 });

  try {
    // 1. Subscription Plans (integer paise)
    const plans = [
      ['00000000-0000-0000-0000-000000000001', 'Starter', 49900, 499000, 250, 15, 2048],
      ['00000000-0000-0000-0000-000000000002', 'Standard', 99900, 999000, 750, 40, 5120],
      ['00000000-0000-0000-0000-000000000003', 'Professional', 199900, 1999000, 2000, 100, 15360],
      ['00000000-0000-0000-0000-000000000004', 'Enterprise', 499900, 4999000, 10000, 500, 51200],
    ];
    for (const p of plans) {
      await pool.query(
        `INSERT INTO subscription_plans (id, name, price_monthly_paise, price_annual_paise, student_limit, staff_limit, storage_mb)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (name) DO UPDATE SET
           price_monthly_paise = EXCLUDED.price_monthly_paise,
           price_annual_paise = EXCLUDED.price_annual_paise`,
        p
      );
    }

    // 2. System Roles & Permissions
    const roles = [
      ['10000000-0000-0000-0000-000000000001', 'INSTITUTION_ADMIN', 'Institution Admin', true, 'Full campus administration access'],
      ['10000000-0000-0000-0000-000000000002', 'PRINCIPAL', 'Principal / Academic Head', true, 'Academic, faculty, exams, and timetable oversight'],
      ['10000000-0000-0000-0000-000000000003', 'ACCOUNTANT', 'Accountant', true, 'Fee collection, receipts, discounts, and financial reports'],
      ['10000000-0000-0000-0000-000000000004', 'TEACHER', 'Teacher / Faculty', true, 'Assigned classes, attendance, marks, timetable, notices'],
      ['10000000-0000-0000-0000-000000000005', 'STUDENT', 'Student & Parent Portal', true, 'Own attendance, fee history, timetable, results, notices'],
    ];
    for (const r of roles) {
      await pool.query(
        `INSERT INTO roles (id, institution_id, code, name, is_system_role, description)
         VALUES ($1, NULL, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING`,
        r
      );
    }

    const permissions = [
      ['20000000-0000-0000-0000-000000000001', 'institution.read', 'institution', 'View institution settings and profile'],
      ['20000000-0000-0000-0000-000000000002', 'institution.manage', 'institution', 'Manage institution settings, memberships, and sessions'],
      ['20000000-0000-0000-0000-000000000003', 'students.read', 'students', 'View enrolled students'],
      ['20000000-0000-0000-0000-000000000004', 'students.write', 'students', 'Admit, edit, and manage student credentials'],
      ['20000000-0000-0000-0000-000000000005', 'fees.collect', 'fees', 'Collect student fee payments and issue receipts'],
      ['20000000-0000-0000-0000-000000000006', 'academics.write', 'academics', 'Mark attendance, enter marks, manage classes/timetable'],
      ['20000000-0000-0000-0000-000000000007', 'portal.self', 'portal', 'Access own student & parent portal'],
    ];
    for (const perm of permissions) {
      await pool.query(
        `INSERT INTO permissions (id, code, module, description)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (code) DO NOTHING`,
        perm
      );
    }

    // Grant permissions per role
    const rolePermMap = {
      INSTITUTION_ADMIN: ['institution.read', 'institution.manage', 'students.read', 'students.write', 'fees.collect', 'academics.write'],
      PRINCIPAL: ['institution.read', 'students.read', 'students.write', 'academics.write'],
      ACCOUNTANT: ['institution.read', 'students.read', 'fees.collect'],
      TEACHER: ['institution.read', 'students.read', 'academics.write'],
      STUDENT: ['portal.self'],
    };
    for (const [roleCode, permCodes] of Object.entries(rolePermMap)) {
      const rRow = await pool.query(`SELECT id FROM roles WHERE institution_id IS NULL AND code = $1`, [roleCode]);
      if (rRow.rows.length === 0) continue;
      for (const pCode of permCodes) {
        const pRow = await pool.query(`SELECT id FROM permissions WHERE code = $1`, [pCode]);
        if (pRow.rows.length === 0) continue;
        await pool.query(
          `INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [rRow.rows[0].id, pRow.rows[0].id]
        );
      }
    }

    // 3. Development Tenant Institutions (KIMT, DPC, Pinnacle, Sandbox)
    const insts = [
      {
        id: '11111111-1111-1111-1111-111111111111',
        slug: 'kimt',
        name: 'KIMT - Kartike Institute of Management and Technology',
        legalName: 'Kartike Educational Society',
        type: 'COLLEGE',
        board: 'UP Board / AICTE Affiliated',
        reg: 'REG-UP-2018-8842',
        email: 'admin@kimt.edu.in',
        phone: '+91 98765 43210',
        line1: 'Plot 14, Knowledge Park III',
        city: 'Greater Noida',
        state: 'Uttar Pradesh',
        pin: '201310',
        color: '#1e40af',
        prefix: 'KIMT',
        planId: '00000000-0000-0000-0000-000000000003',
      },
      {
        id: '22222222-2222-2222-2222-222222222222',
        slug: 'dpc',
        name: 'Delhi Public Collegiate',
        legalName: 'Delhi Public Collegiate Foundation',
        type: 'SCHOOL',
        board: 'CBSE Affiliated',
        reg: 'CBSE-AFF-213098',
        email: 'admin@dpc.edu.in',
        phone: '+91 98123 45678',
        line1: 'Sector 21C',
        city: 'Faridabad',
        state: 'Haryana',
        pin: '121001',
        color: '#059669',
        prefix: 'DPC',
        planId: '00000000-0000-0000-0000-000000000003',
      },
      {
        id: '33333333-3333-3333-3333-333333333333',
        slug: 'pinnacle',
        name: 'Pinnacle IIT & Medical Academy',
        legalName: 'Pinnacle Tutorials Pvt Ltd',
        type: 'COACHING',
        board: 'Competitive Coaching',
        reg: 'COACH-DL-2021',
        email: 'info@pinnacle.in',
        phone: '+91 99999 12345',
        line1: 'B-14 Kalu Sarai',
        city: 'New Delhi',
        state: 'Delhi',
        pin: '110016',
        color: '#d97706',
        prefix: 'PIN',
        planId: '00000000-0000-0000-0000-000000000002',
      },
      {
        id: '44444444-4444-4444-4444-444444444444',
        slug: 'clean-sandbox',
        name: 'Clean Sandbox Academy',
        legalName: 'Fresh Sandbox Institution',
        type: 'SCHOOL',
        board: 'Customizable (CBSE / Board / Coaching)',
        reg: 'NEW-TENANT-2026',
        email: 'admin@sandbox.edu.in',
        phone: '+91 90000 00000',
        line1: 'Main Campus',
        city: 'Noida',
        state: 'Uttar Pradesh',
        pin: '201301',
        color: '#1e40af',
        prefix: 'SBX',
        planId: '00000000-0000-0000-0000-000000000003',
      },
    ];

    for (const i of insts) {
      await pool.query(
        `INSERT INTO institutions (id, slug, name, legal_name, institution_type, affiliation_board, registration_number, contact_email, contact_phone, address_line1, city, state, postal_code, academic_session, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, '2026-2027', TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [i.id, i.slug, i.name, i.legalName, i.type, i.board, i.reg, i.email, i.phone, i.line1, i.city, i.state, i.pin]
      );
      await pool.query(
        `INSERT INTO institution_settings (institution_id, receipt_prefix, admission_number_prefix, primary_color)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (institution_id) DO NOTHING`,
        [i.id, i.prefix, i.prefix, i.color]
      );
      await pool.query(
        `INSERT INTO institution_subscriptions (institution_id, plan_id, billing_cycle, current_period_start, current_period_end, status)
         SELECT $1, $2, 'ANNUAL', CURRENT_DATE, CURRENT_DATE + INTERVAL '365 days', 'ACTIVE'
         WHERE NOT EXISTS (SELECT 1 FROM institution_subscriptions WHERE institution_id = $1)`,
        [i.id, i.planId]
      );
    }

    // 4. Development Users with Better Auth Hashed Credentials (scrypt — NO plaintext stored)
    const devSeedPass = process.env.DEV_SEED_PASSWORD || 'EduCoreDev@2026';

    await seedUser({
      pool,
      userId: 'u_superadmin',
      loginId: 'SUPERADMIN',
      username: 'superadmin',
      email: 'superadmin@educore.in',
      fullName: 'Ravi Kartik (Platform Owner)',
      phone: '+91 8410617268',
      plainPassword: devSeedPass,
      defaultInstitutionId: null,
      isSuperAdmin: true,
    });

    await seedUser({
      pool,
      userId: 'u_kimt_admin',
      loginId: 'KIMT-ADMIN',
      username: 'kimt-admin',
      email: 'admin@kimt.edu.in',
      fullName: 'Dr. S. K. Verma',
      plainPassword: devSeedPass,
      defaultInstitutionId: '11111111-1111-1111-1111-111111111111',
      membership: { institutionId: '11111111-1111-1111-1111-111111111111', roleCode: 'INSTITUTION_ADMIN' },
    });

    await seedUser({
      pool,
      userId: 'u_kimt_accountant',
      loginId: 'KIMT-ACC',
      username: 'kimt-acc',
      email: 'accountant@kimt.edu.in',
      fullName: 'Ramesh Chand Srivastava',
      plainPassword: devSeedPass,
      defaultInstitutionId: '11111111-1111-1111-1111-111111111111',
      membership: { institutionId: '11111111-1111-1111-1111-111111111111', roleCode: 'ACCOUNTANT' },
    });

    await seedUser({
      pool,
      userId: 'u_kimt_teacher',
      loginId: 'KIMT-TEACHER',
      username: 'kimt-teacher',
      email: 'teacher@kimt.edu.in',
      fullName: 'Dr. Alok Nath',
      plainPassword: devSeedPass,
      defaultInstitutionId: '11111111-1111-1111-1111-111111111111',
      membership: { institutionId: '11111111-1111-1111-1111-111111111111', roleCode: 'TEACHER' },
    });

    await seedUser({
      pool,
      userId: 'u_kimt_student_101',
      loginId: 'KIMT:ADM-2024-0042',
      username: 'kimt__adm-2024-0042',
      email: 'aman.verma@student.kimt.edu.in',
      fullName: 'Aman Verma',
      plainPassword: devSeedPass,
      defaultInstitutionId: '11111111-1111-1111-1111-111111111111',
      membership: {
        institutionId: '11111111-1111-1111-1111-111111111111',
        roleCode: 'STUDENT',
        portalLoginId: 'ADM-2024-0042',
      },
    });

    await seedUser({
      pool,
      userId: 'u_dpc_admin',
      loginId: 'DPC-ADMIN',
      username: 'dpc-admin',
      email: 'admin@dpc.edu.in',
      fullName: 'Mrs. Sunita Malhotra',
      plainPassword: devSeedPass,
      defaultInstitutionId: '22222222-2222-2222-2222-222222222222',
      membership: { institutionId: '22222222-2222-2222-2222-222222222222', roleCode: 'INSTITUTION_ADMIN' },
    });

    console.log('Development Phase 1 database seed completed cleanly (hashed passwords via Better Auth scrypt).');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});

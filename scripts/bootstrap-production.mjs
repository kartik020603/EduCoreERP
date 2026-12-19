import crypto from 'node:crypto';
import { Pool } from 'pg';
import { hashPassword } from 'better-auth/crypto';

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

async function seedReferenceCatalog(client) {
  const roles = [
    ['INSTITUTION_ADMIN', 'Institution Admin', 'Full access to institution modules and settings'],
    ['PRINCIPAL', 'Principal / Academic Admin', 'Academic sessions, students, teachers, exams, timetable and notices'],
    ['ACCOUNTANT', 'Accountant', 'Fee collection, receipts, outstanding dues, discounts and reversals'],
    ['TEACHER', 'Teacher', 'Assigned classes, attendance marking, marks entry, timetable and notices'],
    ['STUDENT', 'Student / Parent', 'Unified self-service portal for fees, receipts, attendance, results and notices'],
  ];

  for (const [code, name, desc] of roles) {
    await client.query(
      `INSERT INTO roles (institution_id, code, name, is_system_role, description)
       VALUES (NULL, $1, $2, TRUE, $3)
       ON CONFLICT (code) WHERE institution_id IS NULL DO NOTHING`,
      [code, name, desc]
    );
  }

  const permissions = [
    ['students.read', 'students', 'View student profiles'],
    ['students.write', 'students', 'Create and edit student records'],
    ['fees.read', 'fees', 'View fee structures, dues and receipts'],
    ['fees.collect', 'fees', 'Record fee payments and generate receipts'],
    ['fees.reverse', 'fees', 'Record explicit payment reversals and refunds'],
    ['academics.manage', 'academics', 'Manage classes, sections, subjects, teachers and timetable'],
    ['attendance.mark', 'attendance', 'Mark and update daily attendance'],
    ['exams.manage', 'exams', 'Create exams, enter marks and generate report cards'],
    ['notices.manage', 'notices', 'Publish institution notices'],
    ['settings.manage', 'settings', 'Manage institution settings and session rollover'],
    ['portal.self', 'portal', 'Access own Student/Parent portal records'],
  ];

  for (const [code, mod, desc] of permissions) {
    await client.query(
      `INSERT INTO permissions (code, module, description)
       VALUES ($1, $2, $3)
       ON CONFLICT (code) DO NOTHING`,
      [code, mod, desc]
    );
  }

  const roleMap = {
    INSTITUTION_ADMIN: permissions.map((p) => p[0]).filter((c) => c !== 'portal.self'),
    PRINCIPAL: [
      'students.read', 'students.write', 'fees.read', 'academics.manage',
      'attendance.mark', 'exams.manage', 'notices.manage', 'settings.manage',
    ],
    ACCOUNTANT: ['students.read', 'fees.read', 'fees.collect', 'fees.reverse'],
    TEACHER: ['students.read', 'attendance.mark', 'exams.manage', 'notices.manage'],
    STUDENT: ['portal.self'],
  };

  for (const [roleCode, perms] of Object.entries(roleMap)) {
    for (const permCode of perms) {
      await client.query(
        `INSERT INTO role_permissions (role_id, permission_id)
         SELECT r.id, p.id FROM roles r, permissions p
         WHERE r.institution_id IS NULL AND r.code = $1 AND p.code = $2
         ON CONFLICT DO NOTHING`,
        [roleCode, permCode]
      );
    }
  }

  const plans = [
    ['00000000-0000-0000-0000-000000000001', 'Starter', 49900, 598800, 250, 25, 2000],
    ['00000000-0000-0000-0000-000000000002', 'Standard', 99900, 1198800, 750, 60, 5000],
    ['00000000-0000-0000-0000-000000000003', 'Professional', 199900, 2398800, 2500, 200, 10000],
    ['00000000-0000-0000-0000-000000000004', 'Enterprise', 499900, 5998800, 10000, 1000, 50000],
  ];

  for (const [id, name, monthly, annual, stuLim, staffLim, storageMb] of plans) {
    await client.query(
      `INSERT INTO subscription_plans (id, name, price_monthly_paise, price_annual_paise, student_limit, staff_limit, storage_mb)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (name) DO NOTHING`,
      [id, name, monthly, annual, stuLim, staffLim, storageMb]
    );
  }
}

async function upsertUser({ client, userId, loginId, username, email, fullName, phone, plainPassword, defaultInstitutionId, isSuperAdmin, membership }) {
  const passwordHash = await hashPassword(plainPassword);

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

  const uRow = await client.query(`SELECT "id" FROM "user" WHERE "email" = $1`, [email.toLowerCase()]);
  const actualUserId = uRow.rows[0].id;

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
       default_institution_id = EXCLUDED.default_institution_id,
       is_super_admin = EXCLUDED.is_super_admin,
       is_active = TRUE,
       updated_at = NOW()`,
    [actualUserId, loginId, fullName, phone || null, defaultInstitutionId || null, isSuperAdmin]
  );

  if (membership) {
    const rRes = await client.query(`SELECT id FROM roles WHERE institution_id IS NULL AND code = $1`, [membership.roleCode]);
    if (rRes.rows[0]) {
      await client.query(
        `INSERT INTO institution_memberships (institution_id, user_id, role_id, role_code, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (institution_id, user_id) DO UPDATE SET
           role_id = EXCLUDED.role_id, role_code = EXCLUDED.role_code, is_active = TRUE, updated_at = NOW()`,
        [membership.institutionId, actualUserId, rRes.rows[0].id, membership.roleCode]
      );
    }
  }
}

async function main() {
  const dbUrl = normalizePgUrl(process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL);
  if (!dbUrl) {
    throw new Error('Missing DATABASE_URL_UNPOOLED or DATABASE_URL in environment.');
  }

  const bootstrapPassword = process.env.PROD_ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');
  const pool = new Pool({ connectionString: dbUrl });

  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await seedReferenceCatalog(client);

      const kimtId = '11111111-1111-1111-1111-111111111111';
      await client.query(
        `INSERT INTO institutions (id, slug, name, legal_name, institution_type, affiliation_board, registration_number, contact_email, contact_phone, address_line1, city, state, postal_code, academic_session, is_active)
         VALUES ($1, 'kimt', 'KIMT - Kartike Institute of Management and Technology', 'Kartike Educational Society', 'COLLEGE', 'UP Board / AICTE Affiliated', 'REG-UP-2018-8842', 'admin@kimt.edu.in', '+91 8410617268', 'Plot 14, Knowledge Park III', 'Greater Noida', 'Uttar Pradesh', '201310', '2026-2027', TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [kimtId]
      );
      await client.query(
        `INSERT INTO institution_settings (institution_id, receipt_prefix, admission_number_prefix, primary_color)
         VALUES ($1, 'KIMT', 'KIMT', '#1e40af')
         ON CONFLICT (institution_id) DO NOTHING`,
        [kimtId]
      );
      await client.query(
        `INSERT INTO academic_sessions (institution_id, session_name, is_current)
         VALUES ($1, '2026-2027', TRUE)
         ON CONFLICT (institution_id, session_name) DO NOTHING`,
        [kimtId]
      );
      await client.query(
        `INSERT INTO institution_subscriptions (institution_id, plan_id, billing_cycle, current_period_start, current_period_end, status)
         SELECT $1, '00000000-0000-0000-0000-000000000003', 'ANNUAL', CURRENT_DATE, CURRENT_DATE + INTERVAL '365 days', 'ACTIVE'
         WHERE NOT EXISTS (SELECT 1 FROM institution_subscriptions WHERE institution_id = $1)`,
        [kimtId]
      );

      await upsertUser({
        client,
        userId: 'u_superadmin',
        loginId: 'SUPERADMIN',
        username: 'superadmin',
        email: 'superadmin@educore.in',
        fullName: 'Ravi Kartik (Platform Owner)',
        phone: '+91 8410617268',
        plainPassword: bootstrapPassword,
        defaultInstitutionId: null,
        isSuperAdmin: true,
      });

      await upsertUser({
        client,
        userId: 'u_kimt_admin',
        loginId: 'KIMT-ADMIN',
        username: 'kimt-admin',
        email: 'admin@kimt.edu.in',
        fullName: 'KIMT Administrator',
        phone: '+91 8410617268',
        plainPassword: bootstrapPassword,
        defaultInstitutionId: kimtId,
        isSuperAdmin: false,
        membership: { institutionId: kimtId, roleCode: 'INSTITUTION_ADMIN' },
      });

      await client.query('COMMIT');
      console.log('Production catalog & initial admin bootstrap complete.');
      if (!process.env.PROD_ADMIN_PASSWORD) {
        console.log('Generated one-time bootstrap password:', bootstrapPassword);
      }
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Production bootstrap failed:', err.message);
  process.exit(1);
});

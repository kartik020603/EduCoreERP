import crypto from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { DbClient, getOwnerPool } from '@/lib/db/pool';

export async function updateStudentProfile(
  client: DbClient,
  params: {
    institutionId: string;
    studentId: string;
    actorUserId: string;
    updates: {
      firstName?: string;
      lastName?: string;
      rollNumber?: string;
      gender?: 'MALE' | 'FEMALE' | 'OTHER';
      className?: string;
      sectionName?: string;
      parentName?: string;
      parentPhone?: string;
      parentEmail?: string;
      emergencyPhone?: string;
      address?: string;
      status?: 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'ALUMNI';
      totalFeePaise?: number;
      discountPaise?: number;
      discountRuleId?: string | null;
    };
  }
) {
  const existingRes = await client.query(
    `SELECT * FROM students WHERE institution_id = $1 AND id = $2 FOR UPDATE`,
    [params.institutionId, params.studentId]
  );
  const existing = existingRes.rows[0];
  if (!existing) throw new Error('Student record not found.');

  const u = params.updates;
  const totalFeePaise =
    u.totalFeePaise !== undefined ? Math.max(0, Math.trunc(u.totalFeePaise)) : Number(existing.total_fee_paise);
  const discountPaise =
    u.discountPaise !== undefined ? Math.max(0, Math.trunc(u.discountPaise)) : Number(existing.discount_paise);
  const paidFeePaise = Number(existing.paid_fee_paise || 0);
  const balanceFeePaise = Math.max(0, totalFeePaise - discountPaise - paidFeePaise);

  const nextClassName = u.className?.trim() || String(existing.class_name);
  const nextSectionName = u.sectionName?.trim() || String(existing.section_name);

  const classRes = await client.query(
    `SELECT id FROM classes WHERE institution_id = $1 AND session_name = $2 AND name = $3 LIMIT 1`,
    [params.institutionId, String(existing.session_name), nextClassName]
  );
  const classId = classRes.rows[0]?.id ? String(classRes.rows[0].id) : existing.class_id;

  let sectionId = existing.section_id;
  if (classId) {
    const secRes = await client.query(
      `SELECT id FROM sections WHERE institution_id = $1 AND class_id = $2 AND name = $3 LIMIT 1`,
      [params.institutionId, classId, nextSectionName]
    );
    sectionId = secRes.rows[0]?.id ? String(secRes.rows[0].id) : null;
  }

  const updRes = await client.query(
    `UPDATE students SET
       first_name = $1,
       last_name = $2,
       roll_number = $3,
       gender = $4,
       class_id = $5,
       section_id = $6,
       class_name = $7,
       section_name = $8,
       parent_name = $9,
       parent_phone = $10,
       parent_email = $11,
       emergency_phone = $12,
       address = $13,
       status = $14,
       total_fee_paise = $15,
       discount_paise = $16,
       discount_rule_id = $17,
       balance_fee_paise = $18,
       updated_at = NOW()
     WHERE institution_id = $19 AND id = $20
     RETURNING *`,
    [
      u.firstName?.trim() ?? existing.first_name,
      u.lastName?.trim() ?? existing.last_name,
      u.rollNumber?.trim() ?? existing.roll_number,
      u.gender ?? existing.gender,
      classId,
      sectionId,
      nextClassName,
      nextSectionName,
      u.parentName?.trim() ?? existing.parent_name,
      u.parentPhone?.trim() ?? existing.parent_phone,
      u.parentEmail !== undefined ? u.parentEmail?.trim() || null : existing.parent_email,
      u.emergencyPhone?.trim() ?? existing.emergency_phone,
      u.address !== undefined ? u.address.trim() : existing.address,
      u.status ?? existing.status,
      totalFeePaise,
      discountPaise,
      u.discountRuleId !== undefined ? u.discountRuleId : existing.discount_rule_id,
      balanceFeePaise,
      params.institutionId,
      params.studentId,
    ]
  );

  await client.query(
    `UPDATE enrollments
     SET class_id = $1, section_id = $2, class_name = $3, section_name = $4, roll_number = $5
     WHERE institution_id = $6 AND student_id = $7 AND session_name = $8`,
    [
      classId,
      sectionId,
      nextClassName,
      nextSectionName,
      u.rollNumber?.trim() ?? existing.roll_number,
      params.institutionId,
      params.studentId,
      String(existing.session_name),
    ]
  );

  await client.query(
    `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
     VALUES ($1, $2, 'STUDENT_UPDATED', 'students', $3, $4::JSONB)`,
    [params.institutionId, params.actorUserId, params.studentId, JSON.stringify({ className: nextClassName })]
  );

  return updRes.rows[0];
}

/**
 * Provisions or updates Better Auth scrypt credentials for a Student Portal account.
 * Verifies uniqueness of portal_login_id strictly within institutionId.
 */
export async function provisionStudentPortalCredentials(params: {
  institutionId: string;
  studentId: string;
  portalLoginId: string;
  plainPassword: string;
  actorUserId: string;
}): Promise<{ ok: true; portalLoginId: string } | { ok: false; status: number; error: string }> {
  const cleanLogin = params.portalLoginId.trim();
  if (!cleanLogin) {
    return { ok: false, status: 400, error: 'Student User ID cannot be empty.' };
  }
  if (!params.plainPassword || params.plainPassword.length < 6) {
    return { ok: false, status: 400, error: 'Password must be at least 6 characters long.' };
  }

  const ownerPool = getOwnerPool();
  const client = await ownerPool.connect();
  try {
    await client.query('BEGIN');

    const stuRes = await client.query(
      `SELECT id, institution_id, first_name, last_name, portal_user_id
       FROM students WHERE id = $1 AND institution_id = $2 FOR UPDATE`,
      [params.studentId, params.institutionId]
    );
    const stu = stuRes.rows[0];
    if (!stu) {
      await client.query('ROLLBACK');
      return { ok: false, status: 404, error: 'Student not found in this institution.' };
    }

    const dupMem = await client.query(
      `SELECT student_id FROM institution_memberships
       WHERE institution_id = $1 AND LOWER(portal_login_id) = LOWER($2) AND (student_id IS NULL OR student_id <> $3)
       LIMIT 1`,
      [params.institutionId, cleanLogin, params.studentId]
    );
    if (dupMem.rows[0]) {
      await client.query('ROLLBACK');
      return { ok: false, status: 409, error: `User ID "${cleanLogin}" is already assigned to another student.` };
    }

    const instRes = await client.query(`SELECT slug FROM institutions WHERE id = $1`, [params.institutionId]);
    const instSlug = String(instRes.rows[0]?.slug || 'inst').toLowerCase();
    const fullName = `${stu.first_name} ${stu.last_name || ''}`.trim();
    const scopedUsername = `${instSlug}__${cleanLogin.toLowerCase().replace(/[^a-z0-9._-]/g, '_')}`;
    const syntheticEmail = `${scopedUsername}@student.${instSlug}.educore.local`;
    const passwordHash = await hashPassword(params.plainPassword);

    let userId = stu.portal_user_id ? String(stu.portal_user_id) : null;
    if (!userId) {
      userId = `u_stu_${crypto.randomUUID().replace(/-/g, '')}`;
      await client.query(
        `INSERT INTO "user" ("id", "name", "email", "emailVerified", "username", "displayUsername")
         VALUES ($1, $2, $3, TRUE, $4, $5)`,
        [userId, fullName, syntheticEmail, scopedUsername, cleanLogin]
      );
      await client.query(
        `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password", "updatedAt")
         VALUES ($1, $2, 'credential', $3, $4, CURRENT_TIMESTAMP)`,
        [`acct_${crypto.randomUUID().replace(/-/g, '')}`, userId, userId, passwordHash]
      );
      await client.query(
        `INSERT INTO user_profiles (user_id, login_id, full_name, default_institution_id, is_super_admin, is_active)
         VALUES ($1, $2, $3, $4, FALSE, TRUE)`,
        [userId, `${instSlug.toUpperCase()}:${cleanLogin}`, fullName, params.institutionId]
      );
    } else {
      await client.query(
        `UPDATE "user" SET "name" = $1, "username" = $2, "displayUsername" = $3, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $4`,
        [fullName, scopedUsername, cleanLogin, userId]
      );
      await client.query(
        `UPDATE "account" SET "password" = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE "userId" = $2 AND "providerId" = 'credential'`,
        [passwordHash, userId]
      );
      await client.query(
        `UPDATE user_profiles SET login_id = $1, full_name = $2, updated_at = NOW() WHERE user_id = $3`,
        [`${instSlug.toUpperCase()}:${cleanLogin}`, fullName, userId]
      );
    }

    const roleRes = await client.query(`SELECT id FROM roles WHERE institution_id IS NULL AND code = 'STUDENT' LIMIT 1`);
    const studentRoleId = roleRes.rows[0].id;

    await client.query(
      `INSERT INTO institution_memberships (institution_id, user_id, role_id, role_code, student_id, portal_login_id, is_active)
       VALUES ($1, $2, $3, 'STUDENT', $4, $5, TRUE)
       ON CONFLICT (institution_id, user_id) DO UPDATE SET
         student_id = EXCLUDED.student_id,
         portal_login_id = EXCLUDED.portal_login_id,
         is_active = TRUE,
         updated_at = NOW()`,
      [params.institutionId, userId, studentRoleId, params.studentId, cleanLogin]
    );

    await client.query(
      `UPDATE students SET portal_login_id = $1, portal_user_id = $2, updated_at = NOW() WHERE id = $3 AND institution_id = $4`,
      [cleanLogin, userId, params.studentId, params.institutionId]
    );

    await client.query(
      `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
       VALUES ($1, $2, 'STUDENT_PORTAL_CREDENTIALS_UPDATED', 'students', $3, $4::JSONB)`,
      [params.institutionId, params.actorUserId, params.studentId, JSON.stringify({ portalLoginId: cleanLogin })]
    );

    await client.query('COMMIT');
    return { ok: true, portalLoginId: cleanLogin };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function rolloverAcademicSession(
  client: DbClient,
  params: {
    institutionId: string;
    actorUserId: string;
    nextSession: string;
  }
) {
  const cleanNext = params.nextSession.trim();
  if (!cleanNext) throw new Error('Target financial/academic session is required.');

  const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1 FOR UPDATE`, [
    params.institutionId,
  ]);
  const currentSession = String(instRes.rows[0]?.academic_session || '2026-2027');
  if (cleanNext === currentSession) {
    throw new Error(`Already operating in session ${currentSession}.`);
  }

  const dupArch = await client.query(
    `SELECT id FROM session_archives WHERE institution_id = $1 AND session_name = $2 LIMIT 1`,
    [params.institutionId, cleanNext]
  );
  if (dupArch.rows[0]) {
    throw new Error(`Session ${cleanNext} already exists in archived history.`);
  }

  const stuStatsRes = await client.query(
    `SELECT COUNT(*)::INT AS cnt FROM students WHERE institution_id = $1 AND session_name = $2`,
    [params.institutionId, currentSession]
  );
  const payStatsRes = await client.query(
    `SELECT COALESCE(SUM(amount_paise), 0)::BIGINT AS total_paise
     FROM payments WHERE institution_id = $1 AND session_name = $2 AND status = 'PAID'`,
    [params.institutionId, currentSession]
  );

  const archivedStudentsCount = Number(stuStatsRes.rows[0]?.cnt || 0);
  const totalCollectionPaise = Number(payStatsRes.rows[0]?.total_paise || 0);
  const closedAt = new Date().toISOString().split('T')[0];

  const archRes = await client.query(
    `INSERT INTO session_archives (institution_id, session_name, closed_at, archived_students_count, total_collection_paise, snapshot)
     VALUES ($1, $2, $3, $4, $5, $6::JSONB)
     ON CONFLICT (institution_id, session_name) DO UPDATE SET
       closed_at = EXCLUDED.closed_at,
       archived_students_count = EXCLUDED.archived_students_count,
       total_collection_paise = EXCLUDED.total_collection_paise
     RETURNING *`,
    [
      params.institutionId,
      currentSession,
      closedAt,
      archivedStudentsCount,
      totalCollectionPaise,
      JSON.stringify({ archivedFromSession: currentSession, migratedToSession: cleanNext }),
    ]
  );

  await client.query(
    `INSERT INTO academic_sessions (institution_id, session_name, is_current, closed_at, archived_students_count, archived_collection_paise)
     VALUES ($1, $2, FALSE, $3, $4, $5)
     ON CONFLICT (institution_id, session_name) DO UPDATE SET
       is_current = FALSE, closed_at = EXCLUDED.closed_at,
       archived_students_count = EXCLUDED.archived_students_count,
       archived_collection_paise = EXCLUDED.archived_collection_paise`,
    [params.institutionId, currentSession, closedAt, archivedStudentsCount, totalCollectionPaise]
  );

  await client.query(
    `INSERT INTO academic_sessions (institution_id, session_name, is_current)
     VALUES ($1, $2, TRUE)
     ON CONFLICT (institution_id, session_name) DO UPDATE SET is_current = TRUE`,
    [params.institutionId, cleanNext]
  );

  await client.query(`UPDATE institutions SET academic_session = $1, updated_at = NOW() WHERE id = $2`, [
    cleanNext,
    params.institutionId,
  ]);

  // Copy teachers, classes, sections, subjects, fee_heads & discount_rules cleanly into nextSession
  const teacherIdMap = new Map<string, string>();
  const oldTeachers = await client.query(
    `SELECT * FROM teachers WHERE institution_id = $1 AND session_name = $2`,
    [params.institutionId, currentSession]
  );
  for (const t of oldTeachers.rows) {
    const insT = await client.query(
      `INSERT INTO teachers (institution_id, session_name, employee_id, full_name, email, phone, gender, designation, department, qualification, joining_date, assigned_subjects, assigned_classes, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::JSONB, $13::JSONB, $14)
       ON CONFLICT (institution_id, session_name, employee_id) DO NOTHING
       RETURNING id`,
      [
        params.institutionId,
        cleanNext,
        t.employee_id,
        t.full_name,
        t.email,
        t.phone,
        t.gender,
        t.designation,
        t.department,
        t.qualification,
        t.joining_date,
        JSON.stringify(t.assigned_subjects || []),
        JSON.stringify(t.assigned_classes || []),
        t.status,
      ]
    );
    if (insT.rows[0]?.id) teacherIdMap.set(String(t.id), String(insT.rows[0].id));
  }

  const oldClasses = await client.query(
    `SELECT * FROM classes WHERE institution_id = $1 AND session_name = $2`,
    [params.institutionId, currentSession]
  );
  for (const c of oldClasses.rows) {
    const insC = await client.query(
      `INSERT INTO classes (institution_id, session_name, name, subjects)
       VALUES ($1, $2, $3, $4::JSONB)
       ON CONFLICT (institution_id, session_name, name) DO NOTHING
       RETURNING id`,
      [params.institutionId, cleanNext, c.name, JSON.stringify(c.subjects || [])]
    );
    if (insC.rows[0]?.id) {
      const newClassId = String(insC.rows[0].id);
      const oldSecs = await client.query(`SELECT * FROM sections WHERE institution_id = $1 AND class_id = $2`, [
        params.institutionId,
        c.id,
      ]);
      for (const sec of oldSecs.rows) {
        const mappedTeacherId = sec.class_teacher_id ? teacherIdMap.get(String(sec.class_teacher_id)) || null : null;
        await client.query(
          `INSERT INTO sections (institution_id, class_id, name, room_number, capacity, class_teacher_id, class_teacher_name)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (class_id, name) DO NOTHING`,
          [params.institutionId, newClassId, sec.name, sec.room_number, sec.capacity, mappedTeacherId, sec.class_teacher_name]
        );
      }
    }
  }

  const oldSubjects = await client.query(
    `SELECT * FROM subjects WHERE institution_id = $1 AND session_name = $2`,
    [params.institutionId, currentSession]
  );
  for (const s of oldSubjects.rows) {
    const mappedTeacherId = s.assigned_teacher_id ? teacherIdMap.get(String(s.assigned_teacher_id)) || null : null;
    await client.query(
      `INSERT INTO subjects (institution_id, session_name, name, code, subject_type, classes, assigned_teacher_id, assigned_teacher_name)
       VALUES ($1, $2, $3, $4, $5, $6::JSONB, $7, $8)`,
      [
        params.institutionId,
        cleanNext,
        s.name,
        s.code,
        s.subject_type,
        JSON.stringify(s.classes || []),
        mappedTeacherId,
        s.assigned_teacher_name,
      ]
    );
  }

  const oldFeeHeads = await client.query(
    `SELECT * FROM fee_heads WHERE institution_id = $1 AND session_name = $2`,
    [params.institutionId, currentSession]
  );
  for (const fh of oldFeeHeads.rows) {
    await client.query(
      `INSERT INTO fee_heads (institution_id, session_name, name, frequency, amount_paise, description)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [params.institutionId, cleanNext, fh.name, fh.frequency, fh.amount_paise, fh.description]
    );
  }

  const oldDiscounts = await client.query(
    `SELECT * FROM discount_rules WHERE institution_id = $1 AND session_name = $2`,
    [params.institutionId, currentSession]
  );
  for (const d of oldDiscounts.rows) {
    await client.query(
      `INSERT INTO discount_rules (institution_id, session_name, name, code, discount_type, value, description, applicable_to, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [params.institutionId, cleanNext, d.name, d.code, d.discount_type, d.value, d.description, d.applicable_to, d.is_active]
    );
  }

  const oldPeriods = await client.query(
    `SELECT * FROM timetable_periods WHERE institution_id = $1 AND session_name = $2`,
    [params.institutionId, currentSession]
  );
  for (const p of oldPeriods.rows) {
    await client.query(
      `INSERT INTO timetable_periods (institution_id, session_name, period_number, name, time_range, is_break)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (institution_id, session_name, period_number) DO NOTHING`,
      [params.institutionId, cleanNext, p.period_number, p.name, p.time_range, p.is_break]
    );
  }

  const oldTimetable = await client.query(
    `SELECT * FROM timetable_entries WHERE institution_id = $1 AND session_name = $2`,
    [params.institutionId, currentSession]
  );
  for (const tt of oldTimetable.rows) {
    const mappedTeacherId = tt.teacher_id ? teacherIdMap.get(String(tt.teacher_id)) || null : null;
    await client.query(
      `INSERT INTO timetable_entries (institution_id, session_name, class_name, section_name, day_of_week, period_number, time_range, subject_name, teacher_id, teacher_name, room_number, is_break)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT DO NOTHING`,
      [
        params.institutionId,
        cleanNext,
        tt.class_name,
        tt.section_name,
        tt.day_of_week,
        tt.period_number,
        tt.time_range,
        tt.subject_name,
        mappedTeacherId,
        tt.teacher_name,
        tt.room_number,
        tt.is_break,
      ]
    );
  }

  await client.query(
    `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
     VALUES ($1, $2, 'SESSION_ROLLOVER', 'academic_sessions', $3, $4::JSONB)`,
    [
      params.institutionId,
      params.actorUserId,
      cleanNext,
      JSON.stringify({ previousSession: currentSession, archivedStudentsCount, totalCollectionPaise }),
    ]
  );

  return {
    previousSession: currentSession,
    nextSession: cleanNext,
    archive: archRes.rows[0],
  };
}

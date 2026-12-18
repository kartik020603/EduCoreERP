import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_ROLES, requireTenantApiContext } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { admitStudent } from '@/lib/phase2/service';

interface LegacyBundlePayload {
  institutionId?: string;
  data?: Record<string, unknown>;
}

/**
 * Safely imports a legacy browser localStorage backup bundle exported by exportLocalStorageErpBundle()
 * strictly into the server-verified institutionId under educore_app RLS.
 */
export async function POST(req: NextRequest) {
  let body: LegacyBundlePayload;
  try {
    body = (await req.json()) as LegacyBundlePayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const authRes = await requireTenantApiContext(req, {
    requestedInstitutionId: body.institutionId ?? undefined,
    allowedRoles: ADMIN_ROLES,
  });
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const raw = body.data || {};
  const legacyStudents = Array.isArray(raw.educore_students)
    ? (raw.educore_students as Record<string, unknown>[])
    : [];
  const legacyClasses = Array.isArray(raw.educore_classes)
    ? (raw.educore_classes as Record<string, unknown>[])
    : [];
  const legacyTeachers = Array.isArray(raw.educore_teachers)
    ? (raw.educore_teachers as Record<string, unknown>[])
    : [];

  try {
    const summary = await withTenantTransaction(ctx, async (client) => {
      const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1`, [
        ctx.institutionId,
      ]);
      const sessionName = String(instRes.rows[0]?.academic_session || '2026-2027');

      let teachersImported = 0;
      let classesImported = 0;
      let studentsImported = 0;

      for (const t of legacyTeachers) {
        if (String(t.institutionId || '') !== ctx.institutionId) continue;
        const ins = await client.query(
          `INSERT INTO teachers (institution_id, session_name, employee_id, full_name, email, phone, gender, designation, department, qualification, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'ACTIVE')
           ON CONFLICT (institution_id, session_name, employee_id) DO NOTHING RETURNING id`,
          [
            ctx.institutionId,
            sessionName,
            String(t.employeeId || `EMP-${Date.now()}`),
            String(t.fullName || 'Imported Faculty'),
            String(t.email || 'faculty@imported.local'),
            String(t.phone || ''),
            String(t.gender || 'MALE'),
            String(t.designation || 'Faculty'),
            String(t.department || 'General'),
            String(t.qualification || ''),
          ]
        );
        if (ins.rows[0]) teachersImported++;
      }

      for (const c of legacyClasses) {
        if (String(c.institutionId || '') !== ctx.institutionId) continue;
        const ins = await client.query(
          `INSERT INTO classes (institution_id, session_name, name, subjects)
           VALUES ($1, $2, $3, $4::JSONB)
           ON CONFLICT (institution_id, session_name, name) DO NOTHING RETURNING id`,
          [
            ctx.institutionId,
            sessionName,
            String(c.name || 'Imported Class'),
            JSON.stringify(Array.isArray(c.subjects) ? c.subjects : []),
          ]
        );
        if (ins.rows[0]) classesImported++;
      }

      for (const s of legacyStudents) {
        if (String(s.institutionId || '') !== ctx.institutionId) continue;
        const adm = String(s.admissionNumber || '').trim();
        if (!adm) continue;
        const exists = await client.query(
          `SELECT id FROM students WHERE institution_id = $1 AND session_name = $2 AND admission_number = $3`,
          [ctx.institutionId, sessionName, adm]
        );
        if (exists.rows[0]) continue;

        await admitStudent(client, {
          institutionId: ctx.institutionId,
          sessionName,
          actorUserId: ctx.userId,
          input: {
            admissionNumber: adm,
            rollNumber: String(s.rollNumber || adm),
            firstName: String(s.firstName || 'Student'),
            lastName: String(s.lastName || ''),
            gender: (s.gender as 'MALE' | 'FEMALE' | 'OTHER') || 'MALE',
            className: String(s.className || 'General'),
            sectionName: String(s.sectionName || 'Section A'),
            parentName: String(s.parentName || 'Parent'),
            parentPhone: String(s.parentPhone || ''),
            emergencyPhone: String(s.emergencyPhone || s.parentPhone || ''),
            address: String(s.address || ''),
            totalFeePaise: Math.max(0, Math.trunc(Number(s.totalFeePaise || 0))),
            portalLoginId: typeof s.portalLoginId === 'string' ? s.portalLoginId : adm,
          },
        });
        studentsImported++;
      }

      await client.query(
        `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
         VALUES ($1, $2, 'LOCAL_STORAGE_IMPORT', 'institutions', $3, $4::JSONB)`,
        [
          ctx.institutionId,
          ctx.userId,
          String(ctx.institutionId),
          JSON.stringify({ teachersImported, classesImported, studentsImported }),
        ]
      );

      return { teachersImported, classesImported, studentsImported };
    });

    return NextResponse.json({ ok: true, summary }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'LocalStorage import failed.' },
      { status: 400 }
    );
  }
}

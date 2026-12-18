import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_ROLES, requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const authRes = await requireTenantApiContext(req, {
    requestedInstitutionId: (body.institutionId as string | undefined) ?? undefined,
    allowedRoles: STAFF_ROLES,
  });
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const action = String(body.action || '');

  // Restrict destructive/admin academic actions cleanly
  if (action.startsWith('DELETE_') && !ADMIN_ROLES.has(ctx.roleCode)) {
    return NextResponse.json({ error: 'Only admin roles can remove classes, subjects, or teachers.' }, { status: 403 });
  }

  try {
    const result = await withTenantTransaction(ctx, async (client) => {
      const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1`, [
        ctx.institutionId,
      ]);
      const sessionName =
        (typeof body.sessionName === 'string' && body.sessionName.trim()) ||
        String(instRes.rows[0]?.academic_session || '2026-2027');

      switch (action) {
        case 'CREATE_CLASS': {
          const name = String(body.name || '').trim();
          const sectionNames = Array.isArray(body.sectionNames) && body.sectionNames.length > 0
            ? (body.sectionNames as string[])
            : ['Section A'];
          const subjects = Array.isArray(body.subjects) ? (body.subjects as string[]) : [];

          const clsRes = await client.query(
            `INSERT INTO classes (institution_id, session_name, name, subjects)
             VALUES ($1, $2, $3, $4::JSONB) RETURNING *`,
            [ctx.institutionId, sessionName, name, JSON.stringify(subjects)]
          );
          const createdCls = clsRes.rows[0];
          const sections = [];
          for (let i = 0; i < sectionNames.length; i++) {
            const secRes = await client.query(
              `INSERT INTO sections (institution_id, class_id, name, room_number, capacity)
               VALUES ($1, $2, $3, $4, 40) RETURNING *`,
              [ctx.institutionId, createdCls.id, String(sectionNames[i]).trim(), `Room ${101 + i}`]
            );
            sections.push(secRes.rows[0]);
          }
          return { academicClass: createdCls, sections };
        }

        case 'ADD_SECTION': {
          const secRes = await client.query(
            `INSERT INTO sections (institution_id, class_id, name, room_number, capacity, class_teacher_id, class_teacher_name)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [
              ctx.institutionId,
              String(body.classId),
              String(body.sectionName || '').trim(),
              String(body.roomNumber || 'Room 101').trim(),
              Math.max(1, Math.trunc(Number(body.capacity || 40))),
              typeof body.classTeacherId === 'string' && body.classTeacherId ? body.classTeacherId : null,
              typeof body.classTeacherName === 'string' ? body.classTeacherName : null,
            ]
          );
          return { section: secRes.rows[0] };
        }

        case 'ASSIGN_CLASS_TEACHER': {
          const upd = await client.query(
            `UPDATE sections
             SET class_teacher_id = $1, class_teacher_name = $2, updated_at = NOW()
             WHERE institution_id = $3 AND class_id = $4 AND id = $5
             RETURNING *`,
            [
              String(body.teacherId),
              String(body.teacherName || ''),
              ctx.institutionId,
              String(body.classId),
              String(body.sectionId),
            ]
          );
          return { section: upd.rows[0] };
        }

        case 'DELETE_CLASS': {
          await client.query(`DELETE FROM classes WHERE institution_id = $1 AND id = $2`, [
            ctx.institutionId,
            String(body.classId),
          ]);
          return { deleted: true };
        }

        case 'DELETE_SECTION': {
          await client.query(
            `DELETE FROM sections WHERE institution_id = $1 AND class_id = $2 AND id = $3`,
            [ctx.institutionId, String(body.classId), String(body.sectionId)]
          );
          return { deleted: true };
        }

        case 'CREATE_SUBJECT': {
          const classesList = Array.isArray(body.classes) ? (body.classes as string[]) : [];
          const subRes = await client.query(
            `INSERT INTO subjects (institution_id, session_name, name, code, subject_type, classes, assigned_teacher_id, assigned_teacher_name)
             VALUES ($1, $2, $3, $4, $5, $6::JSONB, $7, $8) RETURNING *`,
            [
              ctx.institutionId,
              sessionName,
              String(body.name || '').trim(),
              String(body.code || '').trim(),
              String(body.type || 'THEORY'),
              JSON.stringify(classesList),
              typeof body.assignedTeacherId === 'string' && body.assignedTeacherId ? body.assignedTeacherId : null,
              typeof body.assignedTeacherName === 'string' ? body.assignedTeacherName : null,
            ]
          );
          for (const clsName of classesList) {
            await client.query(
              `UPDATE classes
               SET subjects = CASE
                 WHEN NOT (subjects @> $1::JSONB) THEN subjects || $1::JSONB
                 ELSE subjects
               END
               WHERE institution_id = $2 AND session_name = $3 AND name = $4`,
              [JSON.stringify([String(body.name || '').trim()]), ctx.institutionId, sessionName, clsName]
            );
          }
          return { subject: subRes.rows[0] };
        }

        case 'DELETE_SUBJECT': {
          await client.query(`DELETE FROM subjects WHERE institution_id = $1 AND id = $2`, [
            ctx.institutionId,
            String(body.subjectId),
          ]);
          return { deleted: true };
        }

        case 'ASSIGN_SUBJECT_TEACHER': {
          const upd = await client.query(
            `UPDATE subjects SET assigned_teacher_id = $1, assigned_teacher_name = $2, updated_at = NOW()
             WHERE institution_id = $3 AND id = $4 RETURNING *`,
            [
              String(body.teacherId),
              String(body.teacherName || ''),
              ctx.institutionId,
              String(body.subjectId),
            ]
          );
          return { subject: upd.rows[0] };
        }

        case 'REMOVE_SUBJECT_FROM_CLASS': {
          const subRes = await client.query(
            `SELECT name, classes FROM subjects WHERE institution_id = $1 AND id = $2 FOR UPDATE`,
            [ctx.institutionId, String(body.subjectId)]
          );
          const row = subRes.rows[0];
          if (row) {
            const targetCls = String(body.className || '');
            const remaining = (Array.isArray(row.classes) ? (row.classes as string[]) : []).filter(
              (c) => c !== targetCls
            );
            if (remaining.length === 0) {
              await client.query(`DELETE FROM subjects WHERE institution_id = $1 AND id = $2`, [
                ctx.institutionId,
                String(body.subjectId),
              ]);
            } else {
              await client.query(
                `UPDATE subjects SET classes = $1::JSONB, updated_at = NOW() WHERE institution_id = $2 AND id = $3`,
                [JSON.stringify(remaining), ctx.institutionId, String(body.subjectId)]
              );
            }
          }
          return { updated: true };
        }

        case 'REGISTER_TEACHER': {
          const tRes = await client.query(
            `INSERT INTO teachers (
               institution_id, session_name, employee_id, full_name, email, phone,
               gender, designation, department, qualification, joining_date,
               assigned_subjects, assigned_classes, status
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::JSONB, $13::JSONB, $14)
             RETURNING *`,
            [
              ctx.institutionId,
              sessionName,
              String(body.employeeId || `EMP-${Date.now().toString().slice(-4)}`),
              String(body.fullName || '').trim(),
              String(body.email || '').trim(),
              String(body.phone || '').trim(),
              String(body.gender || 'MALE'),
              String(body.designation || 'Faculty').trim(),
              String(body.department || 'General').trim(),
              String(body.qualification || '').trim(),
              typeof body.joiningDate === 'string' && body.joiningDate
                ? body.joiningDate
                : new Date().toISOString().split('T')[0],
              JSON.stringify(Array.isArray(body.assignedSubjects) ? body.assignedSubjects : []),
              JSON.stringify(Array.isArray(body.assignedClasses) ? body.assignedClasses : []),
              String(body.status || 'ACTIVE'),
            ]
          );
          return { teacher: tRes.rows[0] };
        }

        case 'DELETE_TEACHER': {
          await client.query(`DELETE FROM teachers WHERE institution_id = $1 AND id = $2`, [
            ctx.institutionId,
            String(body.teacherId),
          ]);
          return { deleted: true };
        }

        default:
          throw new Error(`Unsupported academic action: ${action}`);
      }
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Academic operation failed.' },
      { status: 400 }
    );
  }
}

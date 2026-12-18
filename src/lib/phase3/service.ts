import { DbClient } from '@/lib/db/pool';
import { calculateGrade } from '@/lib/finance';

export async function saveAttendanceBatch(
  client: DbClient,
  params: {
    institutionId: string;
    sessionName: string;
    actorUserId: string;
    actorName: string;
    records: {
      studentId: string;
      studentName: string;
      rollNumber: string;
      className: string;
      date: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
    }[];
  }
) {
  let savedCount = 0;
  const studentIds = new Set<string>();

  for (const r of params.records) {
    await client.query(
      `INSERT INTO attendance_records (
         institution_id, session_name, student_id, student_name, roll_number,
         class_name, attendance_date, status, recorded_by_user_id, recorded_by_name
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (institution_id, student_id, attendance_date) DO UPDATE SET
         status = EXCLUDED.status,
         recorded_by_user_id = EXCLUDED.recorded_by_user_id,
         recorded_by_name = EXCLUDED.recorded_by_name,
         updated_at = NOW()`,
      [
        params.institutionId,
        params.sessionName,
        r.studentId,
        r.studentName,
        r.rollNumber,
        r.className,
        r.date,
        r.status,
        params.actorUserId,
        params.actorName,
      ]
    );
    studentIds.add(r.studentId);
    savedCount++;
  }

  for (const sid of studentIds) {
    await client.query(
      `UPDATE students s
       SET attendance_percent = COALESCE((
         SELECT ROUND(
           (COUNT(*) FILTER (WHERE ar.status IN ('PRESENT', 'LATE'))::NUMERIC / NULLIF(COUNT(*), 0)) * 100,
           2
         )
         FROM attendance_records ar
         WHERE ar.institution_id = $1 AND ar.student_id = $2 AND ar.session_name = $3
       ), 100.00),
       updated_at = NOW()
       WHERE s.institution_id = $1 AND s.id = $2`,
      [params.institutionId, sid, params.sessionName]
    );
  }

  await client.query(
    `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
     VALUES ($1, $2, 'ATTENDANCE_MARKED', 'attendance_records', $3, $4::JSONB)`,
    [
      params.institutionId,
      params.actorUserId,
      params.records[0]?.date || new Date().toISOString().split('T')[0],
      JSON.stringify({ savedCount }),
    ]
  );

  return { savedCount };
}

export async function createExamination(
  client: DbClient,
  params: {
    institutionId: string;
    sessionName: string;
    name: string;
    type: string;
    className?: string;
    sectionName?: string;
    subjectName?: string;
    maxMarks?: number;
    passMarks?: number;
    startDate: string;
    endDate: string;
  }
) {
  const maxMarks = Math.max(1, Math.trunc(Number(params.maxMarks || 100)));
  const passMarks = Math.min(maxMarks, Math.max(0, Math.trunc(Number(params.passMarks ?? 40))));

  const res = await client.query(
    `INSERT INTO examinations (
       institution_id, session_name, name, exam_type, class_name,
       section_name, subject_name, max_marks, pass_marks, start_date, end_date, is_published
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE)
     RETURNING *`,
    [
      params.institutionId,
      params.sessionName,
      params.name.trim(),
      params.type || 'UNIT_TEST',
      params.className?.trim() || 'ALL',
      params.sectionName?.trim() || 'ALL',
      params.subjectName?.trim() || 'ALL',
      maxMarks,
      passMarks,
      params.startDate,
      params.endDate,
    ]
  );
  return res.rows[0];
}

export async function saveExamMarksBatch(
  client: DbClient,
  params: {
    institutionId: string;
    sessionName: string;
    actorUserId: string;
    marks: {
      examId: string;
      studentId: string;
      studentName: string;
      className: string;
      subjectName: string;
      maxMarks: number;
      passMarks: number;
      marksObtained: number;
    }[];
  }
) {
  let savedCount = 0;
  for (const m of params.marks) {
    const maxMarks = Math.max(1, Math.trunc(Number(m.maxMarks || 100)));
    const passMarks = Math.min(maxMarks, Math.max(0, Math.trunc(Number(m.passMarks ?? 40))));
    const obtained = Number(m.marksObtained || 0);
    if (obtained < 0 || obtained > maxMarks) {
      throw new Error(`Invalid marks ${obtained} for ${m.studentName} (${m.subjectName}); max is ${maxMarks}.`);
    }
    const pct = (obtained / maxMarks) * 100;
    const gradeInfo = calculateGrade(pct);
    const status = obtained >= passMarks ? 'PASS' : 'FAIL';

    await client.query(
      `INSERT INTO exam_marks (
         institution_id, session_name, exam_id, student_id, student_name,
         class_name, subject_name, max_marks, pass_marks, marks_obtained, grade, result_status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (institution_id, exam_id, student_id, subject_name) DO UPDATE SET
         marks_obtained = EXCLUDED.marks_obtained,
         grade = EXCLUDED.grade,
         result_status = EXCLUDED.result_status,
         updated_at = NOW()`,
      [
        params.institutionId,
        params.sessionName,
        m.examId,
        m.studentId,
        m.studentName,
        m.className,
        m.subjectName,
        maxMarks,
        passMarks,
        obtained,
        gradeInfo.grade,
        status,
      ]
    );
    savedCount++;
  }

  // Synchronize persisted Report Card aggregates for affected (examId, studentId) pairs
  const pairs = new Map<string, { examId: string; studentId: string }>();
  for (const m of params.marks) {
    pairs.set(`${m.examId}:${m.studentId}`, { examId: m.examId, studentId: m.studentId });
  }

  for (const { examId, studentId } of pairs.values()) {
    const aggRes = await client.query(
      `SELECT COALESCE(SUM(max_marks), 0)::INT AS total_max,
              COALESCE(SUM(marks_obtained), 0)::NUMERIC AS total_obtained
       FROM exam_marks WHERE institution_id = $1 AND exam_id = $2 AND student_id = $3`,
      [params.institutionId, examId, studentId]
    );
    const totalMax = Number(aggRes.rows[0]?.total_max || 0);
    const totalObtained = Number(aggRes.rows[0]?.total_obtained || 0);
    if (totalMax <= 0) continue;

    const pct = Number(((totalObtained / totalMax) * 100).toFixed(2));
    const overallGrade = calculateGrade(pct).grade;
    const stuRes = await client.query(
      `SELECT attendance_percent FROM students WHERE institution_id = $1 AND id = $2`,
      [params.institutionId, studentId]
    );
    const attPct = Number(stuRes.rows[0]?.attendance_percent ?? 100);

    await client.query(
      `INSERT INTO report_cards (
         institution_id, session_name, exam_id, student_id, total_max, total_obtained,
         percentage, overall_grade, class_rank, attendance_percent, teacher_remarks, principal_remarks
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9, 'Consistent academic progress.', 'Promoted / Approved.')
       ON CONFLICT (institution_id, exam_id, student_id) DO UPDATE SET
         total_max = EXCLUDED.total_max,
         total_obtained = EXCLUDED.total_obtained,
         percentage = EXCLUDED.percentage,
         overall_grade = EXCLUDED.overall_grade,
         attendance_percent = EXCLUDED.attendance_percent,
         generated_at = NOW()`,
      [params.institutionId, params.sessionName, examId, studentId, totalMax, totalObtained, pct, overallGrade, attPct]
    );
  }

  await client.query(
    `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
     VALUES ($1, $2, 'EXAM_MARKS_SAVED', 'exam_marks', $3, $4::JSONB)`,
    [params.institutionId, params.actorUserId, params.marks[0]?.examId || 'batch', JSON.stringify({ savedCount })]
  );

  return { savedCount };
}

export async function addTimetableSlotServer(
  client: DbClient,
  params: {
    institutionId: string;
    sessionName: string;
    className: string;
    sectionName?: string;
    dayOfWeek: string;
    periodNumber: number;
    timeRange: string;
    subject: string;
    teacherName: string;
    roomNumber: string;
    isBreak?: boolean;
  }
): Promise<{ ok: true; slot: Record<string, unknown> } | { ok: false; conflictError: string }> {
  const sec = (params.sectionName || '').trim();
  const isBreak = Boolean(params.isBreak);

  if (!isBreak) {
    // 1. Check teacher double-booking
    if (params.teacherName.trim()) {
      const tClash = await client.query(
        `SELECT class_name, section_name FROM timetable_entries
         WHERE institution_id = $1 AND session_name = $2 AND day_of_week = $3 AND period_number = $4
           AND is_break = FALSE AND LOWER(teacher_name) = LOWER($5)
           AND NOT (class_name = $6 AND section_name = $7)
         LIMIT 1`,
        [
          params.institutionId,
          params.sessionName,
          params.dayOfWeek,
          params.periodNumber,
          params.teacherName.trim(),
          params.className,
          sec,
        ]
      );
      if (tClash.rows[0]) {
        const clashLabel = tClash.rows[0].section_name
          ? `${tClash.rows[0].class_name} (${tClash.rows[0].section_name})`
          : tClash.rows[0].class_name;
        return {
          ok: false,
          conflictError: `Teacher Conflict: ${params.teacherName} is already assigned to ${clashLabel} during this period!`,
        };
      }
    }

    // 2. Check room double-booking
    if (params.roomNumber.trim()) {
      const rClash = await client.query(
        `SELECT class_name, section_name FROM timetable_entries
         WHERE institution_id = $1 AND session_name = $2 AND day_of_week = $3 AND period_number = $4
           AND is_break = FALSE AND LOWER(room_number) = LOWER($5)
           AND NOT (class_name = $6 AND section_name = $7)
         LIMIT 1`,
        [
          params.institutionId,
          params.sessionName,
          params.dayOfWeek,
          params.periodNumber,
          params.roomNumber.trim(),
          params.className,
          sec,
        ]
      );
      if (rClash.rows[0]) {
        const clashLabel = rClash.rows[0].section_name
          ? `${rClash.rows[0].class_name} (${rClash.rows[0].section_name})`
          : rClash.rows[0].class_name;
        return {
          ok: false,
          conflictError: `Room Conflict: Room ${params.roomNumber} is already occupied by ${clashLabel} during this period!`,
        };
      }
    }
  }

  // 3. Check existing class+section slot
  const cClash = await client.query(
    `SELECT subject_name FROM timetable_entries
     WHERE institution_id = $1 AND session_name = $2 AND class_name = $3 AND section_name = $4
       AND day_of_week = $5 AND period_number = $6
     LIMIT 1`,
    [params.institutionId, params.sessionName, params.className, sec, params.dayOfWeek, params.periodNumber]
  );
  if (cClash.rows[0]) {
    return {
      ok: false,
      conflictError: `Slot Conflict: ${params.className}${sec ? ` (${sec})` : ''} already has ${cClash.rows[0].subject_name} scheduled in this period!`,
    };
  }

  const teacherLookup = params.teacherName.trim()
    ? await client.query(
        `SELECT id FROM teachers WHERE institution_id = $1 AND session_name = $2 AND LOWER(full_name) = LOWER($3) LIMIT 1`,
        [params.institutionId, params.sessionName, params.teacherName.trim()]
      )
    : { rows: [] };
  const teacherId = teacherLookup.rows[0]?.id ? String(teacherLookup.rows[0].id) : null;

  const ins = await client.query(
    `INSERT INTO timetable_entries (
       institution_id, session_name, class_name, section_name, day_of_week,
       period_number, time_range, subject_name, teacher_id, teacher_name, room_number, is_break
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING *`,
    [
      params.institutionId,
      params.sessionName,
      params.className,
      sec,
      params.dayOfWeek,
      params.periodNumber,
      params.timeRange,
      params.subject,
      teacherId,
      params.teacherName.trim(),
      params.roomNumber.trim(),
      isBreak,
    ]
  );

  return { ok: true, slot: ins.rows[0] };
}

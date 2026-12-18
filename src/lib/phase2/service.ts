import { DbClient } from '@/lib/db/pool';
import {
  AcademicClass,
  AttendanceRecord,
  DiscountRule,
  Examination,
  ExamMark,
  FeeHeadConfig,
  FeeTransaction,
  Institution,
  Notice,
  PaymentMode,
  PeriodDefinition,
  SessionArchive,
  Student,
  Subject,
  Teacher,
  TimetableSlot,
} from '@/types/erp.types';

function assertPositiveInt(value: unknown, label: string): number {
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
  return num;
}

function assertNonNegativeInt(value: unknown, label: string): number {
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num < 0) {
    throw new Error(`${label} must be a non-negative integer.`);
  }
  return num;
}

function calculateDiscountPaiseFromRule(
  rule: { discount_type: string; value: number },
  originalAmountPaise: number
): number {
  if (rule.discount_type === 'PERCENTAGE') {
    const pct = Math.min(100, Math.max(0, Number(rule.value)));
    return Math.round((originalAmountPaise * pct) / 100);
  }
  return Math.min(originalAmountPaise, Math.max(0, Math.round(Number(rule.value) * 100)));
}

function mapStudentRow(r: Record<string, unknown>): Student {
  return {
    id: String(r.id),
    institutionId: String(r.institution_id),
    admissionNumber: String(r.admission_number),
    rollNumber: String(r.roll_number),
    firstName: String(r.first_name),
    lastName: String(r.last_name || ''),
    gender: (r.gender as Student['gender']) || 'MALE',
    dob: r.dob ? new Date(String(r.dob)).toISOString().split('T')[0] : '',
    bloodGroup: r.blood_group ? String(r.blood_group) : undefined,
    category: r.category ? String(r.category) : undefined,
    admissionDate: r.admission_date
      ? new Date(String(r.admission_date)).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0],
    className: String(r.class_name),
    sectionName: String(r.section_name || 'Section A'),
    parentName: String(r.parent_name),
    parentPhone: String(r.parent_phone),
    parentEmail: r.parent_email ? String(r.parent_email) : undefined,
    emergencyPhone: String(r.emergency_phone),
    address: String(r.address || ''),
    status: (r.status as Student['status']) || 'ACTIVE',
    totalFeePaise: Number(r.total_fee_paise || 0),
    discountRuleId: r.discount_rule_id ? String(r.discount_rule_id) : undefined,
    discountPaise: Number(r.discount_paise || 0),
    paidFeePaise: Number(r.paid_fee_paise || 0),
    balanceFeePaise: Number(r.balance_fee_paise || 0),
    attendancePercent: Number(r.attendance_percent ?? 100),
    portalLoginId: r.portal_login_id ? String(r.portal_login_id) : undefined,
  };
}

function mapPaymentRow(r: Record<string, unknown>): FeeTransaction {
  return {
    id: String(r.id),
    receiptNumber: String(r.receipt_number),
    institutionId: String(r.institution_id),
    studentId: String(r.student_id),
    studentName: String(r.student_name),
    rollNumber: String(r.roll_number),
    className: String(r.class_name),
    amountPaise: Number(r.amount_paise),
    paymentMode: r.payment_mode as PaymentMode,
    transactionRef: r.transaction_ref ? String(r.transaction_ref) : undefined,
    chequeNumber: r.cheque_number ? String(r.cheque_number) : undefined,
    bankName: r.bank_name ? String(r.bank_name) : undefined,
    collectedBy: String(r.collected_by_name),
    timestamp: new Date(String(r.paid_at)).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    status: (r.status as FeeTransaction['status']) || 'PAID',
    items: Array.isArray(r.items) ? (r.items as FeeTransaction['items']) : [],
  };
}

export async function getWorkspaceData(
  client: DbClient,
  institutionId: string,
  requestedSession?: string | null
) {
  const instRes = await client.query(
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
     WHERE i.id = $1`,
    [institutionId]
  );

  const instRow = instRes.rows[0];
  if (!instRow) {
    throw new Error('Institution not found under RLS context.');
  }

  const activeSession = requestedSession?.trim() || String(instRow.academic_session || '2026-2027');

  const [
    sessionsRes,
    archivesRes,
    teachersRes,
    classesRes,
    sectionsRes,
    subjectsRes,
    feeHeadsRes,
    discountsRes,
    studentsRes,
    paymentsRes,
    attendanceRes,
    examsRes,
    marksRes,
    periodsRes,
    timetableRes,
    noticesRes,
  ] = await Promise.all([
    client.query(
      `SELECT session_name, is_current, closed_at, archived_students_count, archived_collection_paise
       FROM academic_sessions WHERE institution_id = $1 ORDER BY created_at DESC`,
      [institutionId]
    ),
    client.query(
      `SELECT id, institution_id, session_name, closed_at, archived_students_count, total_collection_paise, snapshot
       FROM session_archives WHERE institution_id = $1 ORDER BY closed_at DESC`,
      [institutionId]
    ),
    client.query(
      `SELECT * FROM teachers WHERE institution_id = $1 AND session_name = $2 ORDER BY created_at DESC`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM classes WHERE institution_id = $1 AND session_name = $2 ORDER BY name ASC`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM sections WHERE institution_id = $1 ORDER BY name ASC`,
      [institutionId]
    ),
    client.query(
      `SELECT * FROM subjects WHERE institution_id = $1 AND session_name = $2 ORDER BY name ASC`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM fee_heads WHERE institution_id = $1 AND session_name = $2 ORDER BY created_at ASC`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM discount_rules WHERE institution_id = $1 AND session_name = $2 ORDER BY created_at ASC`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM students WHERE institution_id = $1 AND session_name = $2 ORDER BY created_at DESC LIMIT 500`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM payments WHERE institution_id = $1 AND session_name = $2 ORDER BY paid_at DESC LIMIT 500`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM attendance_records WHERE institution_id = $1 AND session_name = $2 ORDER BY attendance_date DESC LIMIT 1000`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM examinations WHERE institution_id = $1 AND session_name = $2 ORDER BY start_date DESC`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM exam_marks WHERE institution_id = $1 AND session_name = $2 ORDER BY created_at DESC LIMIT 2000`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM timetable_periods WHERE institution_id = $1 AND session_name = $2 ORDER BY period_number ASC`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM timetable_entries WHERE institution_id = $1 AND session_name = $2 ORDER BY period_number ASC`,
      [institutionId, activeSession]
    ),
    client.query(
      `SELECT * FROM notices WHERE institution_id = $1 ORDER BY published_date DESC, created_at DESC LIMIT 100`,
      [institutionId]
    ),
  ]);

  const students: Student[] = studentsRes.rows.map(mapStudentRow);
  const transactions: FeeTransaction[] = paymentsRes.rows.map(mapPaymentRow);

  const sectionsByClass = new Map<string, AcademicClass['sections']>();
  for (const sec of sectionsRes.rows) {
    const classId = String(sec.class_id);
    const list = sectionsByClass.get(classId) || [];
    list.push({
      id: String(sec.id),
      name: String(sec.name),
      roomNumber: String(sec.room_number),
      capacity: Number(sec.capacity),
      classTeacherId: sec.class_teacher_id ? String(sec.class_teacher_id) : undefined,
      classTeacherName: sec.class_teacher_name ? String(sec.class_teacher_name) : undefined,
    });
    sectionsByClass.set(classId, list);
  }

  const classes: AcademicClass[] = classesRes.rows.map((c) => {
    const cName = String(c.name);
    const cId = String(c.id);
    return {
      id: cId,
      institutionId,
      name: cName,
      sections: sectionsByClass.get(cId) || [],
      subjects: Array.isArray(c.subjects) ? (c.subjects as string[]) : [],
      studentCount: students.filter((s) => s.className === cName && s.status === 'ACTIVE').length,
    };
  });

  const teachers: Teacher[] = teachersRes.rows.map((t) => ({
    id: String(t.id),
    institutionId,
    employeeId: String(t.employee_id),
    fullName: String(t.full_name),
    email: String(t.email),
    phone: String(t.phone),
    gender: (t.gender as Teacher['gender']) || 'MALE',
    designation: String(t.designation),
    department: String(t.department),
    qualification: String(t.qualification || ''),
    joiningDate: t.joining_date ? new Date(String(t.joining_date)).toISOString().split('T')[0] : '',
    assignedSubjects: Array.isArray(t.assigned_subjects) ? (t.assigned_subjects as string[]) : [],
    assignedClasses: Array.isArray(t.assigned_classes) ? (t.assigned_classes as string[]) : [],
    status: (t.status as Teacher['status']) || 'ACTIVE',
  }));

  const subjects: Subject[] = subjectsRes.rows.map((s) => ({
    id: String(s.id),
    institutionId,
    name: String(s.name),
    code: String(s.code),
    type: (s.subject_type as Subject['type']) || 'THEORY',
    classes: Array.isArray(s.classes) ? (s.classes as string[]) : [],
    assignedTeacherId: s.assigned_teacher_id ? String(s.assigned_teacher_id) : undefined,
    assignedTeacherName: s.assigned_teacher_name ? String(s.assigned_teacher_name) : undefined,
  }));

  const feeHeads: FeeHeadConfig[] = feeHeadsRes.rows.map((fh) => ({
    id: String(fh.id),
    institutionId,
    name: String(fh.name),
    frequency: fh.frequency as FeeHeadConfig['frequency'],
    amountRupees: Math.round(Number(fh.amount_paise) / 100),
    description: String(fh.description || ''),
  }));

  const discountRules: DiscountRule[] = discountsRes.rows.map((d) => ({
    id: String(d.id),
    institutionId,
    name: String(d.name),
    code: String(d.code),
    type: d.discount_type as DiscountRule['type'],
    value: Number(d.value),
    description: String(d.description || ''),
    applicableTo: (d.applicable_to as DiscountRule['applicableTo']) || 'ALL',
    isActive: Boolean(d.is_active),
  }));

  const sessionHistory = archivesRes.rows.map((a) => ({
    session: String(a.session_name),
    closedAt: new Date(String(a.closed_at)).toISOString().split('T')[0],
    archivedStudentsCount: Number(a.archived_students_count || 0),
    archivedCollectionPaise: Number(a.total_collection_paise || 0),
  }));

  const todayIso = new Date().toISOString().slice(0, 10);
  const monthPrefix = todayIso.slice(0, 7);
  let todayCollectionPaise = 0;
  let monthCollectionPaise = 0;
  for (const p of paymentsRes.rows) {
    if (p.status !== 'PAID') continue;
    const paidIso = new Date(String(p.paid_at)).toISOString();
    const amt = Number(p.amount_paise || 0);
    if (paidIso.startsWith(todayIso)) todayCollectionPaise += amt;
    if (paidIso.startsWith(monthPrefix)) monthCollectionPaise += amt;
  }

  const outstandingDuesPaise = students.reduce((sum, st) => sum + st.balanceFeePaise, 0);
  const activeStudentsCount = students.filter((st) => st.status === 'ACTIVE').length;

  const attendance: AttendanceRecord[] = attendanceRes.rows.map((a) => ({
    id: String(a.id),
    institutionId,
    studentId: String(a.student_id),
    studentName: String(a.student_name),
    rollNumber: String(a.roll_number),
    className: String(a.class_name),
    date: new Date(String(a.attendance_date)).toISOString().split('T')[0],
    status: a.status as AttendanceRecord['status'],
    recordedBy: String(a.recorded_by_name),
  }));

  const exams: Examination[] = examsRes.rows.map((e) => ({
    id: String(e.id),
    institutionId,
    name: String(e.name),
    type: e.exam_type as Examination['type'],
    className: String(e.class_name || 'ALL'),
    sectionName: String(e.section_name || 'ALL'),
    subjectName: String(e.subject_name || 'ALL'),
    maxMarks: Number(e.max_marks || 100),
    passMarks: Number(e.pass_marks || 40),
    startDate: new Date(String(e.start_date)).toISOString().split('T')[0],
    endDate: new Date(String(e.end_date)).toISOString().split('T')[0],
    isPublished: Boolean(e.is_published),
  }));

  const marks: ExamMark[] = marksRes.rows.map((m) => ({
    id: String(m.id),
    institutionId,
    examId: String(m.exam_id),
    studentId: String(m.student_id),
    studentName: String(m.student_name),
    className: String(m.class_name),
    subjectName: String(m.subject_name),
    maxMarks: Number(m.max_marks),
    passMarks: Number(m.pass_marks),
    marksObtained: Number(m.marks_obtained),
    grade: String(m.grade),
    status: (m.result_status as ExamMark['status']) || 'PASS',
  }));

  const periods: PeriodDefinition[] = periodsRes.rows.map((p) => ({
    id: String(p.id),
    institutionId,
    periodNumber: Number(p.period_number),
    name: String(p.name),
    timeRange: String(p.time_range),
    isBreak: Boolean(p.is_break),
  }));

  const timetable: TimetableSlot[] = timetableRes.rows.map((t) => ({
    id: String(t.id),
    institutionId,
    className: String(t.class_name),
    sectionName: t.section_name ? String(t.section_name) : undefined,
    dayOfWeek: t.day_of_week as TimetableSlot['dayOfWeek'],
    periodNumber: Number(t.period_number),
    timeRange: String(t.time_range),
    subject: String(t.subject_name),
    teacherName: String(t.teacher_name),
    roomNumber: String(t.room_number),
    isBreak: Boolean(t.is_break),
  }));

  const notices: Notice[] = noticesRes.rows.map((n) => ({
    id: String(n.id),
    institutionId,
    title: String(n.title),
    content: String(n.content),
    author: String(n.author_name),
    date: new Date(String(n.published_date)).toISOString().split('T')[0],
    target: String(n.target || 'ALL'),
    priority: (n.priority as Notice['priority']) || 'NORMAL',
  }));

  const todayAtt = attendance.filter((a) => a.date === todayIso);
  const presentToday = todayAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
  const attendanceTodayPercent =
    todayAtt.length > 0 ? Number(((presentToday / todayAtt.length) * 100).toFixed(1)) : 0;

  const institution: Institution = {
    id: String(instRow.id),
    slug: String(instRow.slug),
    name: String(instRow.name),
    legalName: instRow.legal_name ? String(instRow.legal_name) : undefined,
    type: instRow.institution_type as Institution['type'],
    affiliationBoard: instRow.affiliation_board ? String(instRow.affiliation_board) : undefined,
    registrationNumber: instRow.registration_number ? String(instRow.registration_number) : undefined,
    contactEmail: String(instRow.contact_email),
    contactPhone: String(instRow.contact_phone),
    address: {
      line1: String(instRow.address_line1),
      city: String(instRow.city),
      state: String(instRow.state),
      postalCode: String(instRow.postal_code),
    },
    branding: {
      primaryColor: String(instRow.primary_color || '#1e40af'),
      logoUrl: instRow.logo_url ? String(instRow.logo_url) : undefined,
      currencySymbol: String(instRow.currency_symbol || '₹'),
    },
    stats: {
      totalStudents: students.length,
      activeStudents: activeStudentsCount,
      totalStaff: teachers.length,
      todayCollectionPaise,
      monthCollectionPaise,
      outstandingDuesPaise,
      attendanceTodayPercent,
    },
    subscription: {
      planName: (instRow.plan_name as Institution['subscription']['planName']) || 'Professional',
      priceMonthlyPaise: Number(instRow.price_monthly_paise || 199900),
      studentLimit: Number(instRow.student_limit || 2000),
      status: (instRow.sub_status as Institution['subscription']['status']) || 'ACTIVE',
      expiresAt: instRow.current_period_end
        ? new Date(String(instRow.current_period_end)).toISOString().split('T')[0]
        : '2027-04-01',
    },
    academicSession: String(instRow.academic_session || '2026-2027'),
    sessionHistory,
    isActive: Boolean(instRow.is_active),
  };

  const sessionArchives: SessionArchive[] = archivesRes.rows.map((a) => ({
    id: String(a.id),
    institutionId,
    session: String(a.session_name),
    closedAt: new Date(String(a.closed_at)).toISOString().split('T')[0],
    students: [],
    transactions: [],
    attendance: [],
    exams: [],
    marks: [],
    archivedStudentsCount: Number(a.archived_students_count || 0),
    totalCollectionPaise: Number(a.total_collection_paise || 0),
  }));

  return {
    institution,
    activeSession,
    sessions: sessionsRes.rows,
    sessionArchives,
    teachers,
    classes,
    subjects,
    feeHeads,
    discountRules,
    students,
    transactions,
    attendance,
    exams,
    marks,
    periods,
    timetable,
    notices,
  };
}

export async function admitStudent(
  client: DbClient,
  params: {
    institutionId: string;
    sessionName: string;
    actorUserId: string;
    input: {
      admissionNumber: string;
      rollNumber: string;
      firstName: string;
      lastName?: string;
      gender: 'MALE' | 'FEMALE' | 'OTHER';
      dob?: string;
      bloodGroup?: string;
      category?: string;
      admissionDate?: string;
      className: string;
      sectionName: string;
      parentName: string;
      parentPhone: string;
      parentEmail?: string;
      emergencyPhone: string;
      address?: string;
      totalFeePaise: number;
      discountRuleId?: string | null;
      portalLoginId?: string;
    };
  }
): Promise<Student> {
  const { institutionId, sessionName, actorUserId, input } = params;
  const totalFeePaise = assertNonNegativeInt(input.totalFeePaise, 'totalFeePaise');

  let discountPaise = 0;
  let verifiedDiscountId: string | null = null;
  if (input.discountRuleId) {
    const discRes = await client.query(
      `SELECT id, discount_type, value FROM discount_rules
       WHERE institution_id = $1 AND id = $2 AND is_active = TRUE`,
      [institutionId, input.discountRuleId]
    );
    if (discRes.rows[0]) {
      verifiedDiscountId = String(discRes.rows[0].id);
      discountPaise = calculateDiscountPaiseFromRule(
        {
          discount_type: String(discRes.rows[0].discount_type),
          value: Number(discRes.rows[0].value),
        },
        totalFeePaise
      );
    }
  }

  const netFeePaise = Math.max(0, totalFeePaise - discountPaise);

  const classRes = await client.query(
    `SELECT id FROM classes WHERE institution_id = $1 AND session_name = $2 AND name = $3 LIMIT 1`,
    [institutionId, sessionName, input.className]
  );
  const classId = classRes.rows[0]?.id ? String(classRes.rows[0].id) : null;

  let sectionId: string | null = null;
  if (classId) {
    const secRes = await client.query(
      `SELECT id FROM sections WHERE institution_id = $1 AND class_id = $2 AND name = $3 LIMIT 1`,
      [institutionId, classId, input.sectionName]
    );
    sectionId = secRes.rows[0]?.id ? String(secRes.rows[0].id) : null;
  }

  const cleanPortalLogin = (input.portalLoginId || input.admissionNumber).trim();

  const stuRes = await client.query(
    `INSERT INTO students (
       institution_id, session_name, admission_number, roll_number,
       first_name, last_name, gender, dob, blood_group, category, admission_date,
       class_id, section_id, class_name, section_name,
       parent_name, parent_phone, parent_email, emergency_phone, address, status,
       discount_rule_id, total_fee_paise, discount_paise, paid_fee_paise, balance_fee_paise,
       portal_login_id
     )
     VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
       $12, $13, $14, $15,
       $16, $17, $18, $19, $20, 'ACTIVE',
       $21, $22, $23, 0, $24, $25
     )
     RETURNING *`,
    [
      institutionId,
      sessionName,
      input.admissionNumber.trim(),
      input.rollNumber.trim(),
      input.firstName.trim(),
      (input.lastName || '').trim(),
      input.gender || 'MALE',
      input.dob || null,
      input.bloodGroup || null,
      input.category || 'General',
      input.admissionDate || new Date().toISOString().split('T')[0],
      classId,
      sectionId,
      input.className.trim(),
      input.sectionName.trim() || 'Section A',
      input.parentName.trim(),
      input.parentPhone.trim(),
      input.parentEmail?.trim() || null,
      input.emergencyPhone.trim() || input.parentPhone.trim(),
      input.address?.trim() || '',
      verifiedDiscountId,
      totalFeePaise,
      discountPaise,
      netFeePaise,
      cleanPortalLogin,
    ]
  );

  const inserted = stuRes.rows[0];
  await client.query(
    `INSERT INTO enrollments (institution_id, session_name, student_id, class_id, section_id, class_name, section_name, roll_number, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE')
     ON CONFLICT (institution_id, session_name, student_id) DO NOTHING`,
    [
      institutionId,
      sessionName,
      inserted.id,
      classId,
      sectionId,
      inserted.class_name,
      inserted.section_name,
      inserted.roll_number,
    ]
  );

  await client.query(
    `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
     VALUES ($1, $2, 'STUDENT_ADMITTED', 'students', $3, $4::JSONB)`,
    [
      institutionId,
      actorUserId,
      String(inserted.id),
      JSON.stringify({ admissionNumber: inserted.admission_number, totalFeePaise, discountPaise }),
    ]
  );

  return mapStudentRow(inserted);
}

export async function collectFeePayment(
  client: DbClient,
  params: {
    institutionId: string;
    sessionName: string;
    studentId: string;
    amountPaise: number;
    paymentMode: PaymentMode;
    idempotencyKey: string;
    transactionRef?: string;
    chequeNumber?: string;
    bankName?: string;
    collectedByUserId: string;
    collectedByName: string;
    headBreakdown?: { headName: string; amountPaise: number }[];
  }
): Promise<{
  idempotentReplay: boolean;
  transaction: FeeTransaction;
  student: Student;
}> {
  const amountPaise = assertPositiveInt(params.amountPaise, 'amountPaise');
  const idempotencyKey = params.idempotencyKey.trim();
  if (!idempotencyKey) {
    throw new Error('idempotencyKey is required for financial transactions.');
  }

  // 1. Duplicate / Retry Idempotency Check
  const existingPayRes = await client.query(
    `SELECT * FROM payments WHERE institution_id = $1 AND idempotency_key = $2 LIMIT 1`,
    [params.institutionId, idempotencyKey]
  );
  if (existingPayRes.rows[0]) {
    const stuRes = await client.query(
      `SELECT * FROM students WHERE institution_id = $1 AND id = $2 LIMIT 1`,
      [params.institutionId, String(existingPayRes.rows[0].student_id)]
    );
    return {
      idempotentReplay: true,
      transaction: mapPaymentRow(existingPayRes.rows[0]),
      student: mapStudentRow(stuRes.rows[0]),
    };
  }

  // 2. Lock target student row (FOR UPDATE) to prevent concurrent over-collection races
  const studentRes = await client.query(
    `SELECT * FROM students WHERE institution_id = $1 AND id = $2 FOR UPDATE`,
    [params.institutionId, params.studentId]
  );
  const studentRow = studentRes.rows[0];
  if (!studentRow) {
    throw new Error('Student record not found in your institution.');
  }

  const previousBalancePaise = Number(studentRow.balance_fee_paise || 0);
  if (previousBalancePaise <= 0) {
    throw new Error('Student has zero outstanding balance.');
  }
  if (amountPaise > previousBalancePaise) {
    throw new Error(
      `Payment amount (${amountPaise} paise) exceeds outstanding balance (${previousBalancePaise} paise).`
    );
  }

  // 3. Allocate sequential receipt number atomically from institution_settings
  const seqRes = await client.query(
    `UPDATE institution_settings
     SET receipt_next_number = receipt_next_number + 1, updated_at = NOW()
     WHERE institution_id = $1
     RETURNING receipt_prefix, receipt_next_number - 1 AS issued_seq`,
    [params.institutionId]
  );
  const prefix = String(seqRes.rows[0]?.receipt_prefix || 'RCP').toUpperCase();
  const seqNum = Number(seqRes.rows[0]?.issued_seq || Date.now());
  const receiptNumber = `RCP-${prefix}-${seqNum}`;

  const newPaidPaise = Number(studentRow.paid_fee_paise || 0) + amountPaise;
  const remainingBalancePaise = previousBalancePaise - amountPaise;

  const normalizedItems =
    params.headBreakdown && params.headBreakdown.length > 0
      ? params.headBreakdown
      : [{ headName: 'Tuition & Academic Fee', amountPaise }];

  const studentFullName = `${studentRow.first_name} ${studentRow.last_name || ''}`.trim();

  const payRes = await client.query(
    `INSERT INTO payments (
       institution_id, session_name, student_id, receipt_number, idempotency_key,
       student_name, roll_number, class_name, amount_paise, payment_mode,
       transaction_ref, cheque_number, bank_name,
       collected_by_user_id, collected_by_name, status, items
     )
     VALUES (
       $1, $2, $3, $4, $5,
       $6, $7, $8, $9, $10,
       $11, $12, $13,
       $14, $15, 'PAID', $16::JSONB
     )
     RETURNING *`,
    [
      params.institutionId,
      String(studentRow.session_name || params.sessionName),
      params.studentId,
      receiptNumber,
      idempotencyKey,
      studentFullName,
      String(studentRow.roll_number),
      String(studentRow.class_name),
      amountPaise,
      params.paymentMode,
      params.transactionRef || null,
      params.chequeNumber || null,
      params.bankName || null,
      params.collectedByUserId,
      params.collectedByName,
      JSON.stringify(normalizedItems),
    ]
  );

  const paymentRow = payRes.rows[0];

  await client.query(
    `INSERT INTO receipts (
       institution_id, session_name, payment_id, student_id, receipt_number,
       previous_balance_paise, paid_amount_paise, remaining_balance_paise, snapshot
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::JSONB)`,
    [
      params.institutionId,
      String(studentRow.session_name || params.sessionName),
      paymentRow.id,
      params.studentId,
      receiptNumber,
      previousBalancePaise,
      amountPaise,
      remainingBalancePaise,
      JSON.stringify({
        studentName: studentFullName,
        admissionNumber: studentRow.admission_number,
        rollNumber: studentRow.roll_number,
        className: studentRow.class_name,
        paymentMode: params.paymentMode,
        items: normalizedItems,
      }),
    ]
  );

  const updatedStuRes = await client.query(
    `UPDATE students
     SET paid_fee_paise = $1, balance_fee_paise = $2, updated_at = NOW()
     WHERE institution_id = $3 AND id = $4
     RETURNING *`,
    [newPaidPaise, remainingBalancePaise, params.institutionId, params.studentId]
  );

  await client.query(
    `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
     VALUES ($1, $2, 'FEE_PAYMENT_RECORDED', 'payments', $3, $4::JSONB)`,
    [
      params.institutionId,
      params.collectedByUserId,
      String(paymentRow.id),
      JSON.stringify({
        receiptNumber,
        studentId: params.studentId,
        amountPaise,
        paymentMode: params.paymentMode,
        idempotencyKey,
      }),
    ]
  );

  return {
    idempotentReplay: false,
    transaction: mapPaymentRow(paymentRow),
    student: mapStudentRow(updatedStuRes.rows[0]),
  };
}

export async function reverseFeePayment(
  client: DbClient,
  params: {
    institutionId: string;
    paymentId: string;
    reversalType: 'REVERSAL' | 'REFUND';
    reason: string;
    idempotencyKey: string;
    actorUserId: string;
    actorName: string;
  }
): Promise<{ transaction: FeeTransaction; student: Student; alreadyReversed: boolean }> {
  const idempotencyKey = params.idempotencyKey.trim();
  if (!idempotencyKey) throw new Error('idempotencyKey is required.');

  const payRes = await client.query(
    `SELECT * FROM payments WHERE institution_id = $1 AND id = $2 FOR UPDATE`,
    [params.institutionId, params.paymentId]
  );
  const payRow = payRes.rows[0];
  if (!payRow) {
    throw new Error('Payment record not found in your institution.');
  }

  const stuRes = await client.query(
    `SELECT * FROM students WHERE institution_id = $1 AND id = $2 FOR UPDATE`,
    [params.institutionId, String(payRow.student_id)]
  );
  const stuRow = stuRes.rows[0];

  if (payRow.status === 'REVERSED') {
    return {
      alreadyReversed: true,
      transaction: mapPaymentRow(payRow),
      student: mapStudentRow(stuRow),
    };
  }

  const amountPaise = Number(payRow.amount_paise);

  await client.query(
    `INSERT INTO payment_reversals (
       institution_id, payment_id, student_id, reversal_type,
       amount_paise, reason, idempotency_key, reversed_by_user_id, reversed_by_name
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      params.institutionId,
      params.paymentId,
      String(payRow.student_id),
      params.reversalType,
      amountPaise,
      params.reason.trim() || 'Manual reversal',
      idempotencyKey,
      params.actorUserId,
      params.actorName,
    ]
  );

  const updatedPayRes = await client.query(
    `UPDATE payments SET status = 'REVERSED' WHERE institution_id = $1 AND id = $2 RETURNING *`,
    [params.institutionId, params.paymentId]
  );

  const newPaid = Math.max(0, Number(stuRow.paid_fee_paise || 0) - amountPaise);
  const netPayable = Math.max(0, Number(stuRow.total_fee_paise || 0) - Number(stuRow.discount_paise || 0));
  const newBalance = Math.max(0, netPayable - newPaid);

  const updatedStuRes = await client.query(
    `UPDATE students
     SET paid_fee_paise = $1, balance_fee_paise = $2, updated_at = NOW()
     WHERE institution_id = $3 AND id = $4
     RETURNING *`,
    [newPaid, newBalance, params.institutionId, String(payRow.student_id)]
  );

  await client.query(
    `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
     VALUES ($1, $2, 'FEE_PAYMENT_REVERSED', 'payments', $3, $4::JSONB)`,
    [
      params.institutionId,
      params.actorUserId,
      params.paymentId,
      JSON.stringify({
        reversalType: params.reversalType,
        amountPaise,
        reason: params.reason,
        receiptNumber: payRow.receipt_number,
      }),
    ]
  );

  return {
    alreadyReversed: false,
    transaction: mapPaymentRow(updatedPayRes.rows[0]),
    student: mapStudentRow(updatedStuRes.rows[0]),
  };
}

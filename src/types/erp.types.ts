// EduCore ERP - Comprehensive Multi-Tenant TypeScript Definitions

export type InstitutionType = 'SCHOOL' | 'COACHING' | 'COMPUTER_INSTITUTE' | 'COLLEGE';

export type UserRole = 
  | 'SUPER_ADMIN' 
  | 'INSTITUTION_ADMIN' 
  | 'PRINCIPAL' 
  | 'ACCOUNTANT' 
  | 'TEACHER' 
  | 'PARENT' 
  | 'STUDENT';

export interface User {
  id: string;
  loginId?: string; // Short institution/user login ID e.g. 'KIMT-ADMIN', 'SUPERADMIN'
  email: string;
  password?: string; // Account password for local/pilot SaaS auth
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  role: UserRole;
  institutionId?: string;
  institutionSlug?: string;
  studentId?: string; // Links STUDENT/PARENT portal account to specific Student record
  isSuperAdmin?: boolean;
  isActive?: boolean;
}

export interface Institution {
  id: string;
  slug: string; // e.g. 'kimt', 'dpc', 'pinnacle'
  name: string;
  legalName?: string;
  type: InstitutionType;
  affiliationBoard?: string;
  registrationNumber?: string;
  contactEmail: string;
  contactPhone: string;
  address: {
    line1: string;
    city: string;
    state: string;
    postalCode: string;
  };
  branding: {
    primaryColor: string;
    logoUrl?: string;
    currencySymbol: string;
  };
  stats: {
    totalStudents: number;
    activeStudents: number;
    totalStaff: number;
    todayCollectionPaise: number;
    monthCollectionPaise: number;
    outstandingDuesPaise: number;
    attendanceTodayPercent: number;
  };
  subscription: {
    planName: 'Starter' | 'Standard' | 'Professional' | 'Enterprise';
    priceMonthlyPaise: number;
    studentLimit: number;
    status: 'ACTIVE' | 'TRIAL' | 'PAST_DUE' | 'EXPIRED';
    expiresAt: string;
  };
  academicSession?: string; // e.g. '2026-2027', '2027-2028'
  sessionHistory?: {
    session: string;
    closedAt: string;
    archivedStudentsCount: number;
    archivedCollectionPaise: number;
  }[];
  isActive: boolean;
}

// ==========================================
// ACADEMIC STRUCTURE: CLASSES, SECTIONS & TEACHERS
// ==========================================

export interface ClassSection {
  id: string;
  name: string; // 'Section A', 'Section B'
  roomNumber: string; // 'LT-101'
  capacity: number;
  classTeacherId?: string;
  classTeacherName?: string; // 'Dr. Alok Nath'
}

export interface AcademicClass {
  id: string;
  institutionId: string;
  name: string; // 'BCA 3rd Year', 'Class 10'
  sections: ClassSection[];
  subjects: string[]; // ['Software Engineering', 'Cloud Computing']
  studentCount: number;
}

export interface Teacher {
  id: string;
  institutionId: string;
  employeeId: string; // 'EMP-KIMT-012'
  fullName: string;
  email: string;
  phone: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  designation: string; // 'Associate Professor', 'Senior PGT Teacher'
  department: string; // 'Computer Science', 'Mathematics', 'Commerce'
  qualification: string; // 'M.Tech, Ph.D', 'M.Sc, B.Ed'
  joiningDate: string;
  assignedSubjects: string[];
  assignedClasses: string[];
  status: 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED';
}

export interface Subject {
  id: string;
  institutionId: string;
  name: string; // 'Software Engineering', 'Mathematics'
  code: string; // 'BCA-301', 'MTH-10'
  type: 'THEORY' | 'PRACTICAL' | 'ELECTIVE';
  classes: string[]; // Classes where this subject is taught
  assignedTeacherId?: string;
  assignedTeacherName?: string;
}

// ==========================================
// TIMETABLE & PERIOD CONFIGURATION
// ==========================================

export interface PeriodDefinition {
  id: string;
  institutionId: string;
  periodNumber: number; // 1, 2, 3, 4, 5, 6, 7, 8, 9
  name: string; // 'Period 1', 'Assembly', 'Lunch Break'
  timeRange: string; // '09:00 AM - 10:00 AM'
  isBreak: boolean;
}

export interface TimetableSlot {
  id: string;
  institutionId: string;
  className: string;
  sectionName?: string;
  dayOfWeek: 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY';
  periodNumber: number;
  timeRange: string;
  subject: string;
  teacherName: string;
  roomNumber: string;
  isBreak?: boolean;
}

// ==========================================
// FEE DISCOUNTS & SCHOLARSHIPS
// ==========================================

export interface DiscountRule {
  id: string;
  institutionId: string;
  name: string; // 'Sibling / Double Student Discount', 'Merit Scholarship'
  code: string; // 'SIBLING_20', 'MERIT_50'
  type: 'PERCENTAGE' | 'FIXED_AMOUNT';
  value: number; // e.g. 20 (for 20%) or 5000 (for ₹5,000)
  description: string;
  applicableTo: 'ALL' | 'TUITION_FEE' | 'ADMISSION_FEE';
  isActive: boolean;
}

export interface FeeHeadConfig {
  id: string;
  institutionId: string;
  name: string;
  frequency: 'One-Time' | 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Annual';
  amountRupees: number;
  description: string;
}

// ==========================================
// STUDENTS, FEES & TRANSACTIONS
// ==========================================

export interface Student {
  id: string;
  institutionId: string;
  admissionNumber: string;
  rollNumber: string;
  firstName: string;
  lastName: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  dob: string;
  bloodGroup?: string;
  category?: string;
  admissionDate: string;
  className: string;
  sectionName: string;
  parentName: string;
  parentPhone: string;
  parentEmail?: string;
  emergencyPhone: string;
  address: string;
  status: 'ACTIVE' | 'INACTIVE' | 'TRANSFERRED' | 'ALUMNI';
  totalFeePaise: number;
  discountRuleId?: string;
  discountPaise?: number;
  paidFeePaise: number;
  balanceFeePaise: number;
  attendancePercent: number;
  portalLoginId?: string; // Institute-assigned Student/Parent Portal User ID
  portalPassword?: string; // Institute-assigned Student/Parent Portal Password
}

export type PaymentMode = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'CARD';

export interface FeeTransaction {
  id: string;
  receiptNumber: string;
  institutionId: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  className: string;
  amountPaise: number;
  paymentMode: PaymentMode;
  transactionRef?: string;
  chequeNumber?: string;
  bankName?: string;
  collectedBy: string;
  timestamp: string;
  status: 'PAID' | 'REVERSED';
  items: {
    headName: string;
    amountPaise: number;
  }[];
}

export interface AttendanceRecord {
  id: string;
  institutionId: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  className: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  recordedBy: string;
}

export interface Examination {
  id: string;
  institutionId: string;
  name: string;
  type: 'UNIT_TEST' | 'HALF_YEARLY' | 'ANNUAL' | 'FINAL' | 'PRE_BOARD' | 'MOCK_TEST';
  className?: string; // Target class e.g. 'BCA 3rd Year', 'Class 10', or 'ALL'
  sectionName?: string; // Target section e.g. 'Section A', 'Section B', or 'ALL'
  subjectName?: string; // Target subject e.g. 'Software Engineering', or 'ALL'
  maxMarks?: number; // Default 100 per subject
  passMarks?: number; // Default 40 per subject
  startDate: string;
  endDate: string;
  isPublished: boolean;
}

export interface ExamMark {
  id: string;
  institutionId: string;
  examId: string;
  studentId: string;
  studentName: string;
  className: string;
  subjectName: string;
  maxMarks: number;
  passMarks: number;
  marksObtained: number;
  grade: string;
  status: 'PASS' | 'FAIL';
}

export interface ReportCard {
  student: Student;
  institution: Institution;
  examName: string;
  academicYear: string;
  subjectScores: {
    subject: string;
    maxMarks: number;
    passMarks: number;
    obtainedMarks: number;
    grade: string;
  }[];
  totalMax: number;
  totalObtained: number;
  percentage: number;
  overallGrade: string;
  rank: number;
  attendancePercent: number;
  teacherRemarks: string;
  principalRemarks: string;
}

export interface Notice {
  id: string;
  institutionId: string;
  title: string;
  content: string;
  author: string;
  date: string;
  target: 'ALL' | 'STUDENTS' | 'PARENTS' | 'STAFF' | string;
  priority: 'LOW' | 'NORMAL' | 'URGENT';
}

// ==========================================
// SAAS PLATFORM SUBSCRIPTION PAYMENTS & DEMO LEADS
// ==========================================

export type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'ANNUAL';

export interface SaasSubscriptionPayment {
  id: string;
  invoiceNumber: string;
  institutionId: string;
  institutionName: string;
  planName: 'Starter' | 'Standard' | 'Professional' | 'Enterprise';
  billingCycle: BillingCycle;
  amountPaise: number;
  paymentMode: PaymentMode;
  transactionRef?: string;
  paidOn: string;
  extendedUntil: string;
  recordedBy: string;
  notes?: string;
}

export interface DemoRequest {
  id: string;
  institutionName: string;
  phone: string;
  institutionType: string;
  email?: string;
  submittedAt: string;
  status: 'NEW' | 'CONTACTED' | 'ONBOARDED';
}

export interface SessionArchive {
  id: string;
  institutionId: string;
  session: string;
  closedAt: string;
  students: Student[];
  transactions: FeeTransaction[];
  attendance: AttendanceRecord[];
  exams: Examination[];
  marks: ExamMark[];
  teachers?: Teacher[];
  classes?: AcademicClass[];
  subjects?: Subject[];
  periods?: PeriodDefinition[];
  timetable?: TimetableSlot[];
  feeHeads?: FeeHeadConfig[];
  discounts?: DiscountRule[];
  stats?: Institution['stats'];
  archivedStudentsCount: number;
  totalCollectionPaise: number;
}

// EduCore ERP - Comprehensive Multi-Tenant Data Store
// Provides reliable, persistent, relational data for KIMT pilot and multi-tenant instances

import { 
  Institution, 
  User, 
  Student, 
  FeeTransaction, 
  AttendanceRecord, 
  Examination, 
  ExamMark, 
  TimetableSlot, 
  Notice, 
  AcademicClass, 
  ClassSection,
  Teacher,
  Subject,
  PeriodDefinition,
  DiscountRule,
  FeeHeadConfig,
  ReportCard,
  SaasSubscriptionPayment,
  BillingCycle,
  DemoRequest,
  SessionArchive,
  PaymentMode
} from '@/types/erp.types';
import { calculateGrade } from '@/lib/finance';

// ============================================================================
// 1. INSTITUTIONS SEED
// ============================================================================

export const SEED_INSTITUTIONS: Institution[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'kimt',
    name: 'KIMT - Kartike Institute of Management and Technology',
    legalName: 'Kartike Educational Society',
    type: 'COLLEGE',
    affiliationBoard: 'UP Board / AICTE Affiliated',
    registrationNumber: 'REG-UP-2018-8842',
    contactEmail: 'admin@kimt.edu.in',
    contactPhone: '+91 98765 43210',
    address: {
      line1: 'Plot 14, Knowledge Park III',
      city: 'Greater Noida',
      state: 'Uttar Pradesh',
      postalCode: '201310'
    },
    branding: {
      primaryColor: '#1e40af',
      currencySymbol: '₹'
    },
    stats: {
      totalStudents: 1248,
      activeStudents: 1210,
      totalStaff: 68,
      todayCollectionPaise: 4850000,
      monthCollectionPaise: 86500000,
      outstandingDuesPaise: 32400000,
      attendanceTodayPercent: 94.6
    },
    subscription: {
      planName: 'Professional',
      priceMonthlyPaise: 199900,
      studentLimit: 2000,
      status: 'ACTIVE',
      expiresAt: '2027-04-01'
    },
    academicSession: '2026-2027',
    isActive: true
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    slug: 'dpc',
    name: 'Delhi Public Collegiate',
    legalName: 'Delhi Public Collegiate Foundation',
    type: 'SCHOOL',
    affiliationBoard: 'CBSE Affiliated',
    registrationNumber: 'CBSE-AFF-213098',
    contactEmail: 'admin@dpc.edu.in',
    contactPhone: '+91 98123 45678',
    address: {
      line1: 'Sector 21C',
      city: 'Faridabad',
      state: 'Haryana',
      postalCode: '121001'
    },
    branding: {
      primaryColor: '#059669',
      currencySymbol: '₹'
    },
    stats: {
      totalStudents: 2450,
      activeStudents: 2412,
      totalStaff: 124,
      todayCollectionPaise: 11200000,
      monthCollectionPaise: 240000000,
      outstandingDuesPaise: 68000000,
      attendanceTodayPercent: 96.2
    },
    subscription: {
      planName: 'Professional',
      priceMonthlyPaise: 199900,
      studentLimit: 3000,
      status: 'ACTIVE',
      expiresAt: '2027-05-15'
    },
    academicSession: '2026-2027',
    isActive: true
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    slug: 'pinnacle',
    name: 'Pinnacle IIT & Medical Academy',
    legalName: 'Pinnacle Tutorials Pvt Ltd',
    type: 'COACHING',
    affiliationBoard: 'Competitive Coaching',
    registrationNumber: 'COACH-DL-2021',
    contactEmail: 'info@pinnacle.in',
    contactPhone: '+91 99999 12345',
    address: {
      line1: 'B-14 Kalu Sarai',
      city: 'New Delhi',
      state: 'Delhi',
      postalCode: '110016'
    },
    branding: {
      primaryColor: '#d97706',
      currencySymbol: '₹'
    },
    stats: {
      totalStudents: 890,
      activeStudents: 875,
      totalStaff: 42,
      todayCollectionPaise: 6500000,
      monthCollectionPaise: 125000000,
      outstandingDuesPaise: 41000000,
      attendanceTodayPercent: 91.8
    },
    subscription: {
      planName: 'Standard',
      priceMonthlyPaise: 99900,
      studentLimit: 1000,
      status: 'ACTIVE',
      expiresAt: '2027-02-28'
    },
    academicSession: '2026-2027',
    isActive: true
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    slug: 'clean-sandbox',
    name: 'Clean Sandbox Academy (0 Data)',
    legalName: 'Fresh Sandbox Institution',
    type: 'SCHOOL',
    affiliationBoard: 'Customizable (CBSE / Board / Coaching)',
    registrationNumber: 'NEW-TENANT-2026',
    contactEmail: 'admin@sandbox.edu.in',
    contactPhone: '+91 90000 00000',
    address: {
      line1: 'Main Campus',
      city: 'Noida',
      state: 'Uttar Pradesh',
      postalCode: '201301'
    },
    branding: {
      primaryColor: '#1e40af',
      currencySymbol: '₹'
    },
    stats: {
      totalStudents: 0,
      activeStudents: 0,
      totalStaff: 0,
      todayCollectionPaise: 0,
      monthCollectionPaise: 0,
      outstandingDuesPaise: 0,
      attendanceTodayPercent: 0
    },
    subscription: {
      planName: 'Professional',
      priceMonthlyPaise: 199900,
      studentLimit: 2000,
      status: 'ACTIVE',
      expiresAt: '2027-12-31'
    },
    academicSession: '2026-2027',
    isActive: true
  }
];

// ============================================================================
// 2. DEMO USERS SEED (ALL 7 ROLES)
// ============================================================================

export const SEED_USERS: User[] = [
  {
    id: 'u-superadmin',
    loginId: 'SUPERADMIN',
    email: 'superadmin@educore.in',
    password: 'Admin@2026',
    fullName: 'Ravi Kartik (Platform Owner)',
    phone: '+91 8410617268',
    role: 'SUPER_ADMIN',
    isSuperAdmin: true,
    isActive: true
  },
  {
    id: 'u-kimt-admin',
    loginId: 'KIMT-ADMIN',
    email: 'admin@kimt.edu.in',
    password: 'Kimt@2026',
    fullName: 'Dr. S. K. Verma',
    role: 'INSTITUTION_ADMIN',
    institutionId: '11111111-1111-1111-1111-111111111111',
    institutionSlug: 'kimt',
    isActive: true
  },
  {
    id: 'u-kimt-principal',
    loginId: 'KIMT-PRINCIPAL',
    email: 'principal@kimt.edu.in',
    password: 'Kimt@2026',
    fullName: 'Prof. Narendra Mishra',
    role: 'PRINCIPAL',
    institutionId: '11111111-1111-1111-1111-111111111111',
    institutionSlug: 'kimt',
    isActive: true
  },
  {
    id: 'u-kimt-accountant',
    loginId: 'KIMT-ACC',
    email: 'accountant@kimt.edu.in',
    password: 'Kimt@2026',
    fullName: 'Ramesh Chand Srivastava',
    role: 'ACCOUNTANT',
    institutionId: '11111111-1111-1111-1111-111111111111',
    institutionSlug: 'kimt',
    isActive: true
  },
  {
    id: 'u-kimt-teacher',
    loginId: 'KIMT-TEACHER',
    email: 'teacher@kimt.edu.in',
    password: 'Kimt@2026',
    fullName: 'Dr. Alok Nath',
    role: 'TEACHER',
    institutionId: '11111111-1111-1111-1111-111111111111',
    institutionSlug: 'kimt',
    isActive: true
  },
  {
    id: 'u-kimt-parent',
    loginId: 'KIMT-PARENT',
    email: 'parent@kimt.edu.in',
    password: 'Kimt@2026',
    fullName: 'Mahesh Kumar Verma',
    role: 'PARENT',
    institutionId: '11111111-1111-1111-1111-111111111111',
    institutionSlug: 'kimt',
    studentId: 's-101',
    isActive: true
  },
  {
    id: 'u-kimt-student',
    loginId: 'KIMT-STUDENT',
    email: 'student@kimt.edu.in',
    password: 'Kimt@2026',
    fullName: 'Aman Verma',
    role: 'STUDENT',
    institutionId: '11111111-1111-1111-1111-111111111111',
    institutionSlug: 'kimt',
    studentId: 's-101',
    isActive: true
  },
  {
    id: 'u-dpc-admin',
    loginId: 'DPC-ADMIN',
    email: 'admin@dpc.edu.in',
    password: 'Dpc@2026',
    fullName: 'Mrs. Sunita Malhotra',
    role: 'INSTITUTION_ADMIN',
    institutionId: '22222222-2222-2222-2222-222222222222',
    institutionSlug: 'dpc',
    isActive: true
  },
  {
    id: 'u-pinnacle-admin',
    loginId: 'PINNACLE-ADMIN',
    email: 'info@pinnacle.in',
    password: 'Pinnacle@2026',
    fullName: 'Er. Ankit Bansal',
    role: 'INSTITUTION_ADMIN',
    institutionId: '33333333-3333-3333-3333-333333333333',
    institutionSlug: 'pinnacle',
    isActive: true
  },
  {
    id: 'u-sandbox-admin',
    loginId: 'SANDBOX-ADMIN',
    email: 'admin@sandbox.edu.in',
    password: 'Sandbox@2026',
    fullName: 'Sandbox Administrator',
    role: 'INSTITUTION_ADMIN',
    institutionId: '44444444-4444-4444-4444-444444444444',
    institutionSlug: 'clean-sandbox',
    isActive: true
  }
];

export const SEED_SAAS_PAYMENTS: SaasSubscriptionPayment[] = [
  {
    id: 'sp-1',
    invoiceNumber: 'SAAS-INV-2026-001',
    institutionId: '11111111-1111-1111-1111-111111111111',
    institutionName: 'KIMT - Kartike Institute of Management and Technology',
    planName: 'Professional',
    billingCycle: 'ANNUAL',
    amountPaise: 2398800, // ₹23,988
    paymentMode: 'UPI',
    transactionRef: 'UPI/6102938471',
    paidOn: '2026-04-01',
    extendedUntil: '2027-04-01',
    recordedBy: 'Ravi Kartik (Platform Owner)',
    notes: 'Annual Professional Plan subscription renewal'
  },
  {
    id: 'sp-2',
    invoiceNumber: 'SAAS-INV-2026-002',
    institutionId: '22222222-2222-2222-2222-222222222222',
    institutionName: 'Delhi Public Collegiate',
    planName: 'Professional',
    billingCycle: 'ANNUAL',
    amountPaise: 2398800,
    paymentMode: 'BANK_TRANSFER',
    transactionRef: 'NEFT/HDFC991827',
    paidOn: '2026-05-15',
    extendedUntil: '2027-05-15',
    recordedBy: 'Ravi Kartik (Platform Owner)',
    notes: 'Annual CBSE campus license'
  },
  {
    id: 'sp-3',
    invoiceNumber: 'SAAS-INV-2026-003',
    institutionId: '33333333-3333-3333-3333-333333333333',
    institutionName: 'Pinnacle IIT & Medical Academy',
    planName: 'Standard',
    billingCycle: 'ANNUAL',
    amountPaise: 1198800,
    paymentMode: 'UPI',
    transactionRef: 'UPI/7781239012',
    paidOn: '2026-02-28',
    extendedUntil: '2027-02-28',
    recordedBy: 'Ravi Kartik (Platform Owner)',
    notes: 'Coaching center Standard renewal'
  }
];

// ============================================================================
// 3. FACULTY / TEACHERS SEED (KIMT)
// ============================================================================

export const SEED_TEACHERS: Teacher[] = [
  {
    id: 't-1',
    institutionId: '11111111-1111-1111-1111-111111111111',
    employeeId: 'EMP-KIMT-001',
    fullName: 'Dr. Alok Nath',
    email: 'teacher@kimt.edu.in',
    phone: '+91 98765 11223',
    gender: 'MALE',
    designation: 'Associate Professor & HOD',
    department: 'Computer Science',
    qualification: 'Ph.D in Cloud Computing, M.Tech (CSE)',
    joiningDate: '2020-07-15',
    assignedSubjects: ['Cloud Computing & AWS', 'Cyber Security'],
    assignedClasses: ['BCA 3rd Year', 'BCA 2nd Year'],
    status: 'ACTIVE'
  },
  {
    id: 't-2',
    institutionId: '11111111-1111-1111-1111-111111111111',
    employeeId: 'EMP-KIMT-002',
    fullName: 'Anita Gupta',
    email: 'anita.gupta@kimt.edu.in',
    phone: '+91 98112 33445',
    gender: 'FEMALE',
    designation: 'Assistant Professor',
    department: 'Software Engineering',
    qualification: 'M.Tech (Software Eng), MCA',
    joiningDate: '2021-08-01',
    assignedSubjects: ['Software Engineering', 'Database Systems (DBMS)'],
    assignedClasses: ['BCA 3rd Year', 'BCA 2nd Year'],
    status: 'ACTIVE'
  },
  {
    id: 't-3',
    institutionId: '11111111-1111-1111-1111-111111111111',
    employeeId: 'EMP-KIMT-003',
    fullName: 'Vikram Rao',
    email: 'vikram.rao@kimt.edu.in',
    phone: '+91 99201 55667',
    gender: 'MALE',
    designation: 'Senior Lecturer & Lab Head',
    department: 'Data Analytics',
    qualification: 'M.Sc (Data Science), B.Tech',
    joiningDate: '2022-01-10',
    assignedSubjects: ['Data Analytics with Python', 'Java Programming'],
    assignedClasses: ['BCA 3rd Year', 'BCA 1st Year'],
    status: 'ACTIVE'
  },
  {
    id: 't-4',
    institutionId: '11111111-1111-1111-1111-111111111111',
    employeeId: 'EMP-KIMT-004',
    fullName: 'Prof. Narendra Mishra',
    email: 'principal@kimt.edu.in',
    phone: '+91 98100 99887',
    gender: 'MALE',
    designation: 'Principal & Professor',
    department: 'Management Studies',
    qualification: 'Ph.D, MBA',
    joiningDate: '2018-06-01',
    assignedSubjects: ['Business Ethics & Management'],
    assignedClasses: ['BBA 1st Year', 'BBA 2nd Year'],
    status: 'ACTIVE'
  }
];

// ============================================================================
// 4. SUBJECTS SEED (KIMT)
// ============================================================================

export const SEED_SUBJECTS: Subject[] = [
  { id: 'subj-1', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Cloud Computing & AWS', code: 'BCA-301', type: 'THEORY', classes: ['BCA 3rd Year'], assignedTeacherId: 't-1', assignedTeacherName: 'Dr. Alok Nath' },
  { id: 'subj-2', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Software Engineering', code: 'BCA-302', type: 'THEORY', classes: ['BCA 3rd Year'], assignedTeacherId: 't-2', assignedTeacherName: 'Anita Gupta' },
  { id: 'subj-3', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Data Analytics with Python', code: 'BCA-303', type: 'PRACTICAL', classes: ['BCA 3rd Year'], assignedTeacherId: 't-3', assignedTeacherName: 'Vikram Rao' },
  { id: 'subj-4', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Cyber Security', code: 'BCA-304', type: 'THEORY', classes: ['BCA 3rd Year'], assignedTeacherId: 't-1', assignedTeacherName: 'Dr. Alok Nath' },
  { id: 'subj-5', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Database Systems (DBMS)', code: 'BCA-201', type: 'THEORY', classes: ['BCA 2nd Year'], assignedTeacherId: 't-2', assignedTeacherName: 'Anita Gupta' },
  { id: 'subj-6', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Java Programming', code: 'BCA-202', type: 'PRACTICAL', classes: ['BCA 2nd Year'], assignedTeacherId: 't-3', assignedTeacherName: 'Vikram Rao' }
];

// ============================================================================
// 5. CLASSES & SECTIONS SEED (KIMT - with Class Teachers & Capacity)
// ============================================================================

export const SEED_CLASSES: AcademicClass[] = [
  {
    id: 'c1',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'BCA 1st Year',
    sections: [
      { id: 'sec-1-a', name: 'Section A', roomNumber: 'LT-101', capacity: 60, classTeacherId: 't-3', classTeacherName: 'Vikram Rao' },
      { id: 'sec-1-b', name: 'Section B', roomNumber: 'LT-102', capacity: 60, classTeacherId: 't-2', classTeacherName: 'Anita Gupta' }
    ],
    subjects: ['Computer Fundamentals', 'Programming in C', 'Mathematics I'],
    studentCount: 120
  },
  {
    id: 'c2',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'BCA 2nd Year',
    sections: [
      { id: 'sec-2-a', name: 'Section A', roomNumber: 'LT-103', capacity: 60, classTeacherId: 't-2', classTeacherName: 'Anita Gupta' },
      { id: 'sec-2-b', name: 'Section B', roomNumber: 'LT-104', capacity: 55, classTeacherId: 't-3', classTeacherName: 'Vikram Rao' }
    ],
    subjects: ['Database Systems (DBMS)', 'Java Programming', 'Data Structures'],
    studentCount: 115
  },
  {
    id: 'c3',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'BCA 3rd Year',
    sections: [
      { id: 'sec-3-a', name: 'Section A', roomNumber: 'LT-105', capacity: 60, classTeacherId: 't-1', classTeacherName: 'Dr. Alok Nath' },
      { id: 'sec-3-b', name: 'Section B', roomNumber: 'LT-106', capacity: 50, classTeacherId: 't-2', classTeacherName: 'Anita Gupta' }
    ],
    subjects: ['Cloud Computing & AWS', 'Software Engineering', 'Data Analytics with Python', 'Cyber Security'],
    studentCount: 108
  },
  {
    id: 'c4',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'BBA 1st Year',
    sections: [
      { id: 'sec-4-a', name: 'Section A', roomNumber: 'Room 201', capacity: 60, classTeacherId: 't-4', classTeacherName: 'Prof. Narendra Mishra' }
    ],
    subjects: ['Principles of Management', 'Financial Accounting', 'Business Economics'],
    studentCount: 60
  },
  {
    id: 'c5',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'Class 11 Science',
    sections: [
      { id: 'sec-5-a', name: 'Section A (PCM)', roomNumber: 'Room 301', capacity: 45 },
      { id: 'sec-5-b', name: 'Section B (PCB)', roomNumber: 'Room 302', capacity: 45 }
    ],
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
    studentCount: 90
  },
  {
    id: 'c6',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'Class 12 Science',
    sections: [
      { id: 'sec-6-a', name: 'Section A (PCM)', roomNumber: 'Room 303', capacity: 45 },
      { id: 'sec-6-b', name: 'Section B (PCB)', roomNumber: 'Room 304', capacity: 43 }
    ],
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'Computer Science'],
    studentCount: 88
  }
];

// ============================================================================
// 6. CUSTOMIZABLE PERIOD DEFINITIONS (TIMETABLE GRID)
// ============================================================================

export const SEED_PERIODS: PeriodDefinition[] = [
  { id: 'p-1', institutionId: '11111111-1111-1111-1111-111111111111', periodNumber: 1, name: 'Period 1', timeRange: '09:00 AM - 10:00 AM', isBreak: false },
  { id: 'p-2', institutionId: '11111111-1111-1111-1111-111111111111', periodNumber: 2, name: 'Period 2', timeRange: '10:00 AM - 11:00 AM', isBreak: false },
  { id: 'p-3', institutionId: '11111111-1111-1111-1111-111111111111', periodNumber: 3, name: 'Morning Recess / Tea', timeRange: '11:00 AM - 11:30 AM', isBreak: true },
  { id: 'p-4', institutionId: '11111111-1111-1111-1111-111111111111', periodNumber: 4, name: 'Period 4', timeRange: '11:30 AM - 12:30 PM', isBreak: false },
  { id: 'p-5', institutionId: '11111111-1111-1111-1111-111111111111', periodNumber: 5, name: 'Period 5', timeRange: '12:30 PM - 01:30 PM', isBreak: false },
  { id: 'p-6', institutionId: '11111111-1111-1111-1111-111111111111', periodNumber: 6, name: 'Lunch Break', timeRange: '01:30 PM - 02:15 PM', isBreak: true },
  { id: 'p-7', institutionId: '11111111-1111-1111-1111-111111111111', periodNumber: 7, name: 'Period 7 (Lab / Tutorial)', timeRange: '02:15 PM - 03:15 PM', isBreak: false },
  { id: 'p-8', institutionId: '11111111-1111-1111-1111-111111111111', periodNumber: 8, name: 'Period 8 (Library / Doubt Clearing)', timeRange: '03:15 PM - 04:15 PM', isBreak: false }
];

// ============================================================================
// 7. CUSTOMIZABLE FEE DISCOUNTS & SCHOLARSHIP RULES
// ============================================================================

export const SEED_DISCOUNTS: DiscountRule[] = [
  {
    id: 'disc-1',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'Sibling / Double Student Discount (20%)',
    code: 'SIBLING_20',
    type: 'PERCENTAGE',
    value: 20,
    description: '20% off total tuition fee when two or more siblings are actively enrolled',
    applicableTo: 'TUITION_FEE',
    isActive: true
  },
  {
    id: 'disc-2',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'Merit Academic Scholarship (50%)',
    code: 'MERIT_50',
    type: 'PERCENTAGE',
    value: 50,
    description: '50% merit scholarship for students securing 90%+ in qualifying examinations',
    applicableTo: 'TUITION_FEE',
    isActive: true
  },
  {
    id: 'disc-3',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'Staff Ward Concession (100%)',
    code: 'STAFF_100',
    type: 'PERCENTAGE',
    value: 100,
    description: '100% full tuition fee waiver for children of permanent faculty and administrative staff',
    applicableTo: 'TUITION_FEE',
    isActive: true
  },
  {
    id: 'disc-4',
    institutionId: '11111111-1111-1111-1111-111111111111',
    name: 'Early Bird / Lump-Sum Settlement (₹5,000)',
    code: 'EARLY_5K',
    type: 'FIXED_AMOUNT',
    value: 5000,
    description: 'Flat ₹5,000 discount when full annual fee is cleared in a single transaction',
    applicableTo: 'ALL',
    isActive: true
  }
];

export const SEED_FEE_HEADS: FeeHeadConfig[] = [
  { id: 'fh-1', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Tuition Fee (Standard)', frequency: 'Quarterly', amountRupees: 12000, description: 'Core academic instruction & curriculum access' },
  { id: 'fh-2', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Computer Lab & Cloud Sandbox', frequency: 'Quarterly', amountRupees: 2500, description: 'AWS/GCP sandbox lab access and high-speed internet' },
  { id: 'fh-3', institutionId: '11111111-1111-1111-1111-111111111111', name: 'University Examination Fee', frequency: 'Half-Yearly', amountRupees: 1500, description: 'Semester evaluation, question papers & university fee' },
  { id: 'fh-4', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Admission & Registration Fee', frequency: 'One-Time', amountRupees: 5000, description: 'Initial registration and student ID card generation' },
  { id: 'fh-5', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Library & Online Journal Access', frequency: 'Annual', amountRupees: 2000, description: 'IEEE & ACM digital library access for college cohorts' }
];

// ============================================================================
// 8. STUDENTS SEED (KIMT)
// ============================================================================

export const SEED_STUDENTS: Student[] = [
  {
    id: 's-101',
    institutionId: '11111111-1111-1111-1111-111111111111',
    admissionNumber: 'ADM-2024-0042',
    rollNumber: 'BCA-24-042',
    firstName: 'Aman',
    lastName: 'Verma',
    gender: 'MALE',
    dob: '2005-08-14',
    bloodGroup: 'B+',
    category: 'General',
    admissionDate: '2024-07-10',
    className: 'BCA 3rd Year',
    sectionName: 'Section A',
    parentName: 'Mahesh Kumar Verma',
    parentPhone: '+91 98711 22334',
    parentEmail: 'parent@kimt.edu.in',
    emergencyPhone: '+91 98711 22334',
    address: 'Flat 402, Royal Palms, Beta 1, Greater Noida',
    status: 'ACTIVE',
    totalFeePaise: 4500000,
    paidFeePaise: 3500000,
    balanceFeePaise: 1000000,
    attendancePercent: 96.4,
    portalLoginId: 'ADM-2024-0042',
    portalPassword: 'Student@2026'
  },
  {
    id: 's-102',
    institutionId: '11111111-1111-1111-1111-111111111111',
    admissionNumber: 'ADM-2024-0089',
    rollNumber: 'BCA-24-089',
    firstName: 'Priya',
    lastName: 'Verma',
    gender: 'FEMALE',
    dob: '2006-03-22',
    bloodGroup: 'O+',
    category: 'General',
    admissionDate: '2024-07-12',
    className: 'BCA 3rd Year',
    sectionName: 'Section A',
    parentName: 'Mahesh Kumar Verma',
    parentPhone: '+91 98711 22334',
    parentEmail: 'parent@kimt.edu.in',
    emergencyPhone: '+91 98711 22334',
    address: 'Flat 402, Royal Palms, Beta 1, Greater Noida',
    status: 'ACTIVE',
    totalFeePaise: 4500000,
    paidFeePaise: 4500000,
    balanceFeePaise: 0,
    attendancePercent: 98.2,
    portalLoginId: 'ADM-2024-0089',
    portalPassword: 'Student@2026'
  },
  {
    id: 's-103',
    institutionId: '11111111-1111-1111-1111-111111111111',
    admissionNumber: 'ADM-2024-0112',
    rollNumber: 'BCA-24-112',
    firstName: 'Rohan',
    lastName: 'Gupta',
    gender: 'MALE',
    dob: '2005-11-05',
    bloodGroup: 'A+',
    category: 'OBC',
    admissionDate: '2024-07-15',
    className: 'BCA 3rd Year',
    sectionName: 'Section B',
    parentName: 'Anand Gupta',
    parentPhone: '+91 98991 44556',
    emergencyPhone: '+91 98991 44556',
    address: 'C-22, Gamma 2, Greater Noida',
    status: 'ACTIVE',
    totalFeePaise: 4500000,
    paidFeePaise: 3000000,
    balanceFeePaise: 1500000,
    attendancePercent: 92.1,
    portalLoginId: 'ADM-2024-0112',
    portalPassword: 'Student@2026'
  },
  {
    id: 's-104',
    institutionId: '11111111-1111-1111-1111-111111111111',
    admissionNumber: 'ADM-2025-0015',
    rollNumber: 'BBA-25-015',
    firstName: 'Neha',
    lastName: 'Singh',
    gender: 'FEMALE',
    dob: '2006-09-18',
    bloodGroup: 'AB+',
    category: 'General',
    admissionDate: '2025-07-02',
    className: 'BBA 2nd Year',
    sectionName: 'Section A',
    parentName: 'Sunil Singh',
    parentPhone: '+91 98102 77889',
    emergencyPhone: '+91 98102 77889',
    address: 'Sector 37, Noida',
    status: 'ACTIVE',
    totalFeePaise: 4000000,
    paidFeePaise: 4000000,
    balanceFeePaise: 0,
    attendancePercent: 95.0,
    portalLoginId: 'ADM-2025-0015',
    portalPassword: 'Student@2026'
  },
  {
    id: 's-105',
    institutionId: '11111111-1111-1111-1111-111111111111',
    admissionNumber: 'ADM-2025-0078',
    rollNumber: 'BCA-25-078',
    firstName: 'Rahul',
    lastName: 'Kumar',
    gender: 'MALE',
    dob: '2006-01-30',
    bloodGroup: 'B-',
    category: 'SC',
    admissionDate: '2025-07-08',
    className: 'BCA 2nd Year',
    sectionName: 'Section A',
    parentName: 'Dharampal Kumar',
    parentPhone: '+91 97115 33442',
    emergencyPhone: '+91 97115 33442',
    address: 'Surajpur, Greater Noida',
    status: 'ACTIVE',
    totalFeePaise: 4500000,
    paidFeePaise: 2500000,
    balanceFeePaise: 2000000,
    attendancePercent: 88.5,
    portalLoginId: 'ADM-2025-0078',
    portalPassword: 'Student@2026'
  },
  {
    id: 's-106',
    institutionId: '11111111-1111-1111-1111-111111111111',
    admissionNumber: 'ADM-2026-0004',
    rollNumber: 'BCA-26-004',
    firstName: 'Kavita',
    lastName: 'Sharma',
    gender: 'FEMALE',
    dob: '2007-05-12',
    bloodGroup: 'O-',
    category: 'General',
    admissionDate: '2026-04-10',
    className: 'BCA 1st Year',
    sectionName: 'Section A',
    parentName: 'Devendra Sharma',
    parentPhone: '+91 99100 88221',
    emergencyPhone: '+91 99100 88221',
    address: 'Alpha 1, Greater Noida',
    status: 'ACTIVE',
    totalFeePaise: 4800000,
    paidFeePaise: 2400000,
    balanceFeePaise: 2400000,
    attendancePercent: 96.0,
    portalLoginId: 'ADM-2026-0004',
    portalPassword: 'Student@2026'
  }
];

// ============================================================================
// 9. RECENT TRANSACTIONS SEED
// ============================================================================

export const SEED_TRANSACTIONS: FeeTransaction[] = [
  {
    id: 'tx-8921',
    receiptNumber: 'RCP-KIMT-8921',
    institutionId: '11111111-1111-1111-1111-111111111111',
    studentId: 's-101',
    studentName: 'Aman Verma',
    rollNumber: 'BCA-24-042',
    className: 'BCA 3rd Year',
    amountPaise: 1450000,
    paymentMode: 'UPI',
    transactionRef: 'UPI/20261115/0982348',
    collectedBy: 'Ramesh Chand (Accountant)',
    timestamp: '2026-11-22 10:14 AM',
    status: 'PAID',
    items: [
      { headName: 'Tuition Fee (Q3)', amountPaise: 1100000 },
      { headName: 'Computer Lab Fee', amountPaise: 250000 },
      { headName: 'Exam Fee', amountPaise: 100000 }
    ]
  },
  {
    id: 'tx-8920',
    receiptNumber: 'RCP-KIMT-8920',
    institutionId: '11111111-1111-1111-1111-111111111111',
    studentId: 's-102',
    studentName: 'Priya Verma',
    rollNumber: 'BCA-24-089',
    className: 'BCA 3rd Year',
    amountPaise: 1500000,
    paymentMode: 'UPI',
    transactionRef: 'UPI/20261115/0981902',
    collectedBy: 'Ramesh Chand (Accountant)',
    timestamp: '2026-11-22 09:48 AM',
    status: 'PAID',
    items: [
      { headName: 'Final Semester Clearance', amountPaise: 1500000 }
    ]
  },
  {
    id: 'tx-8919',
    receiptNumber: 'RCP-KIMT-8919',
    institutionId: '11111111-1111-1111-1111-111111111111',
    studentId: 's-103',
    studentName: 'Rohan Gupta',
    rollNumber: 'BCA-24-112',
    className: 'BCA 3rd Year',
    amountPaise: 1000000,
    paymentMode: 'CASH',
    collectedBy: 'Ramesh Chand (Accountant)',
    timestamp: '2026-11-22 09:20 AM',
    status: 'PAID',
    items: [
      { headName: 'Partial Tuition Installment', amountPaise: 1000000 }
    ]
  },
  {
    id: 'tx-8918',
    receiptNumber: 'RCP-KIMT-8918',
    institutionId: '11111111-1111-1111-1111-111111111111',
    studentId: 's-104',
    studentName: 'Neha Singh',
    rollNumber: 'BBA-25-015',
    className: 'BBA 2nd Year',
    amountPaise: 900000,
    paymentMode: 'UPI',
    transactionRef: 'UPI/20261115/0978120',
    collectedBy: 'Ramesh Chand (Accountant)',
    timestamp: '2026-11-21 04:15 PM',
    status: 'PAID',
    items: [
      { headName: 'Tuition Fee (Q2)', amountPaise: 900000 }
    ]
  }
];

// ============================================================================
// 10. ATTENDANCE SEED
// ============================================================================

export const SEED_ATTENDANCE: AttendanceRecord[] = [
  { id: 'att-1', institutionId: '11111111-1111-1111-1111-111111111111', studentId: 's-101', studentName: 'Aman Verma', rollNumber: 'BCA-24-042', className: 'BCA 3rd Year', date: '2026-11-22', status: 'PRESENT', recordedBy: 'Dr. Alok Nath' },
  { id: 'att-2', institutionId: '11111111-1111-1111-1111-111111111111', studentId: 's-102', studentName: 'Priya Verma', rollNumber: 'BCA-24-089', className: 'BCA 3rd Year', date: '2026-11-22', status: 'PRESENT', recordedBy: 'Dr. Alok Nath' },
  { id: 'att-3', institutionId: '11111111-1111-1111-1111-111111111111', studentId: 's-103', studentName: 'Rohan Gupta', rollNumber: 'BCA-24-112', className: 'BCA 3rd Year', date: '2026-11-22', status: 'LATE', recordedBy: 'Dr. Alok Nath' },
  { id: 'att-4', institutionId: '11111111-1111-1111-1111-111111111111', studentId: 's-104', studentName: 'Neha Singh', rollNumber: 'BBA-25-015', className: 'BBA 2nd Year', date: '2026-11-22', status: 'PRESENT', recordedBy: 'Anita Gupta' },
  { id: 'att-5', institutionId: '11111111-1111-1111-1111-111111111111', studentId: 's-105', studentName: 'Rahul Kumar', rollNumber: 'BCA-25-078', className: 'BCA 2nd Year', date: '2026-11-22', status: 'ABSENT', recordedBy: 'Dr. Alok Nath' },
  { id: 'att-6', institutionId: '11111111-1111-1111-1111-111111111111', studentId: 's-106', studentName: 'Kavita Sharma', rollNumber: 'BCA-26-004', className: 'BCA 1st Year', date: '2026-11-22', status: 'PRESENT', recordedBy: 'Vikram Rao' }
];

// ============================================================================
// 11. EXAMINATIONS & MARKS SEED
// ============================================================================

export const SEED_EXAMS: Examination[] = [
  { id: 'ex-1', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Mid-Term Examination 2026', type: 'HALF_YEARLY', className: 'ALL', sectionName: 'ALL', subjectName: 'ALL', maxMarks: 100, passMarks: 40, startDate: '2026-11-28', endDate: '2026-12-05', isPublished: true },
  { id: 'ex-2', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Unit Test 2 (Nov 2026)', type: 'UNIT_TEST', className: 'BCA 3rd Year', sectionName: 'Section A', subjectName: 'ALL', maxMarks: 100, passMarks: 40, startDate: '2026-11-10', endDate: '2026-11-15', isPublished: true },
  { id: 'ex-3', institutionId: '11111111-1111-1111-1111-111111111111', name: 'Annual University Pre-Boards', type: 'PRE_BOARD', className: 'BCA 3rd Year', sectionName: 'ALL', subjectName: 'ALL', maxMarks: 100, passMarks: 40, startDate: '2027-02-15', endDate: '2027-02-25', isPublished: false }
];

export const SEED_MARKS: ExamMark[] = [
  { id: 'm-1', institutionId: '11111111-1111-1111-1111-111111111111', examId: 'ex-2', studentId: 's-101', studentName: 'Aman Verma', className: 'BCA 3rd Year', subjectName: 'Software Engineering', maxMarks: 100, passMarks: 40, marksObtained: 88, grade: 'A2', status: 'PASS' },
  { id: 'm-2', institutionId: '11111111-1111-1111-1111-111111111111', examId: 'ex-2', studentId: 's-101', studentName: 'Aman Verma', className: 'BCA 3rd Year', subjectName: 'Cloud Computing & AWS', maxMarks: 100, passMarks: 40, marksObtained: 94, grade: 'A1', status: 'PASS' },
  { id: 'm-3', institutionId: '11111111-1111-1111-1111-111111111111', examId: 'ex-2', studentId: 's-101', studentName: 'Aman Verma', className: 'BCA 3rd Year', subjectName: 'Data Analytics with Python', maxMarks: 100, passMarks: 40, marksObtained: 91, grade: 'A1', status: 'PASS' },
  { id: 'm-4', institutionId: '11111111-1111-1111-1111-111111111111', examId: 'ex-2', studentId: 's-101', studentName: 'Aman Verma', className: 'BCA 3rd Year', subjectName: 'Cyber Security', maxMarks: 100, passMarks: 40, marksObtained: 85, grade: 'A2', status: 'PASS' },
  { id: 'm-5', institutionId: '11111111-1111-1111-1111-111111111111', examId: 'ex-2', studentId: 's-102', studentName: 'Priya Verma', className: 'BCA 3rd Year', subjectName: 'Software Engineering', maxMarks: 100, passMarks: 40, marksObtained: 96, grade: 'A1', status: 'PASS' },
  { id: 'm-6', institutionId: '11111111-1111-1111-1111-111111111111', examId: 'ex-2', studentId: 's-102', studentName: 'Priya Verma', className: 'BCA 3rd Year', subjectName: 'Cloud Computing & AWS', maxMarks: 100, passMarks: 40, marksObtained: 92, grade: 'A1', status: 'PASS' },
  { id: 'm-7', institutionId: '11111111-1111-1111-1111-111111111111', examId: 'ex-2', studentId: 's-102', studentName: 'Priya Verma', className: 'BCA 3rd Year', subjectName: 'Data Analytics with Python', maxMarks: 100, passMarks: 40, marksObtained: 95, grade: 'A1', status: 'PASS' },
  { id: 'm-8', institutionId: '11111111-1111-1111-1111-111111111111', examId: 'ex-2', studentId: 's-102', studentName: 'Priya Verma', className: 'BCA 3rd Year', subjectName: 'Cyber Security', maxMarks: 100, passMarks: 40, marksObtained: 89, grade: 'A2', status: 'PASS' }
];

// ============================================================================
// 12. TIMETABLE SEED
// ============================================================================

export const SEED_TIMETABLE: TimetableSlot[] = [
  { id: 'tt-1', institutionId: '11111111-1111-1111-1111-111111111111', className: 'BCA 3rd Year', sectionName: 'Section A', dayOfWeek: 'MONDAY', periodNumber: 1, timeRange: '09:00 AM - 10:00 AM', subject: 'Cloud Computing & AWS', teacherName: 'Dr. Alok Nath', roomNumber: 'LT-105' },
  { id: 'tt-2', institutionId: '11111111-1111-1111-1111-111111111111', className: 'BCA 3rd Year', sectionName: 'Section A', dayOfWeek: 'MONDAY', periodNumber: 2, timeRange: '10:00 AM - 11:00 AM', subject: 'Software Engineering', teacherName: 'Anita Gupta', roomNumber: 'LT-105' },
  { id: 'tt-3', institutionId: '11111111-1111-1111-1111-111111111111', className: 'BCA 3rd Year', sectionName: 'Section A', dayOfWeek: 'MONDAY', periodNumber: 3, timeRange: '11:00 AM - 11:30 AM', subject: 'Tea Break', teacherName: '-', roomNumber: '-', isBreak: true },
  { id: 'tt-4', institutionId: '11111111-1111-1111-1111-111111111111', className: 'BCA 3rd Year', sectionName: 'Section A', dayOfWeek: 'MONDAY', periodNumber: 4, timeRange: '11:30 AM - 12:30 PM', subject: 'Data Analytics with Python', teacherName: 'Vikram Rao', roomNumber: 'Lab-3' },
  { id: 'tt-5', institutionId: '11111111-1111-1111-1111-111111111111', className: 'BCA 3rd Year', sectionName: 'Section A', dayOfWeek: 'MONDAY', periodNumber: 5, timeRange: '12:30 PM - 01:30 PM', subject: 'Cyber Security', teacherName: 'Dr. Alok Nath', roomNumber: 'LT-105' },
  { id: 'tt-6', institutionId: '11111111-1111-1111-1111-111111111111', className: 'BCA 2nd Year', sectionName: 'Section A', dayOfWeek: 'MONDAY', periodNumber: 1, timeRange: '09:00 AM - 10:00 AM', subject: 'Database Systems (DBMS)', teacherName: 'Anita Gupta', roomNumber: 'LT-103' },
  { id: 'tt-7', institutionId: '11111111-1111-1111-1111-111111111111', className: 'BCA 2nd Year', sectionName: 'Section A', dayOfWeek: 'MONDAY', periodNumber: 2, timeRange: '10:00 AM - 11:00 AM', subject: 'Java Programming', teacherName: 'Vikram Rao', roomNumber: 'Lab-1' }
];

// ============================================================================
// 13. NOTICES SEED
// ============================================================================

export const SEED_NOTICES: Notice[] = [
  {
    id: 'n-1',
    institutionId: '11111111-1111-1111-1111-111111111111',
    title: 'Semester Fee Clearance Deadline: November 30',
    content: 'All BCA and BBA students with pending tuition dues must clear balances before Nov 30 to download admit cards for the upcoming mid-term exams.',
    author: 'Finance & Accounts Office',
    date: '2026-11-18',
    target: 'ALL',
    priority: 'URGENT'
  },
  {
    id: 'n-2',
    institutionId: '11111111-1111-1111-1111-111111111111',
    title: 'Mid-Term Examination Schedule & Hall Tickets',
    content: 'The date sheet for BCA 3rd Year and 2nd Year Mid-Term theory & lab vivas has been published. Hall tickets can be collected from the department coordinator.',
    author: 'Controller of Examinations',
    date: '2026-11-20',
    target: 'STUDENTS',
    priority: 'NORMAL'
  },
  {
    id: 'n-3',
    institutionId: '11111111-1111-1111-1111-111111111111',
    title: 'Annual Tech Symposium: Hack-Kartike 2026',
    content: 'Registrations are open for the annual 24-hour inter-college hackathon. Grand prize ₹50,000 sponsored by industry partners.',
    author: 'Student Activity Council',
    date: '2026-11-15',
    target: 'ALL',
    priority: 'LOW'
  }
];

// ============================================================================
// MASTER DATA STORE REPOSITORY
// ============================================================================

class ErpDataStore {
  private institutions: Institution[] = [...SEED_INSTITUTIONS];
  private users: User[] = [...SEED_USERS];
  private classes: AcademicClass[] = [...SEED_CLASSES];
  private teachers: Teacher[] = [...SEED_TEACHERS];
  private subjects: Subject[] = [...SEED_SUBJECTS];
  private periods: PeriodDefinition[] = [...SEED_PERIODS];
  private discounts: DiscountRule[] = [...SEED_DISCOUNTS];
  private feeHeads: FeeHeadConfig[] = [...SEED_FEE_HEADS];
  private students: Student[] = [...SEED_STUDENTS];
  private transactions: FeeTransaction[] = [...SEED_TRANSACTIONS];
  private attendance: AttendanceRecord[] = [...SEED_ATTENDANCE];
  private exams: Examination[] = [...SEED_EXAMS];
  private marks: ExamMark[] = [...SEED_MARKS];
  private timetable: TimetableSlot[] = [...SEED_TIMETABLE];
  private notices: Notice[] = [...SEED_NOTICES];
  private saasPayments: SaasSubscriptionPayment[] = [...SEED_SAAS_PAYMENTS];
  private demoRequests: DemoRequest[] = [];
  private sessionArchives: SessionArchive[] = [];
  private viewingSessions: Record<string, string | null> = {};

  constructor() {
    this.loadFromStorage();
  }

  private isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  private loadFromStorage() {
    if (!this.isBrowser()) return;
    try {
      const storedInst = localStorage.getItem('educore_institutions');
      if (storedInst) {
        const parsed: Institution[] = JSON.parse(storedInst);
        // Ensure any newly seeded institutions (like Clean Sandbox) are present
        const missingSeeds = SEED_INSTITUTIONS.filter(
          seed => !parsed.some(p => p.id === seed.id)
        );
        this.institutions = [...parsed, ...missingSeeds];
      }

      const storedUsers = localStorage.getItem('educore_users');
      if (storedUsers) {
        const parsedUsers: User[] = JSON.parse(storedUsers);
        const missingUsers = SEED_USERS.filter(
          seed => !parsedUsers.some(u => u.id === seed.id)
        );
        this.users = [...parsedUsers, ...missingUsers];
      }

      const storedSaasPayments = localStorage.getItem('educore_saas_payments');
      if (storedSaasPayments) this.saasPayments = JSON.parse(storedSaasPayments);

      const storedDemoRequests = localStorage.getItem('educore_demo_requests');
      if (storedDemoRequests) this.demoRequests = JSON.parse(storedDemoRequests);

      const storedClasses = localStorage.getItem('educore_classes');
      if (storedClasses) this.classes = JSON.parse(storedClasses);

      const storedTeachers = localStorage.getItem('educore_teachers');
      if (storedTeachers) this.teachers = JSON.parse(storedTeachers);

      const storedSubjects = localStorage.getItem('educore_subjects');
      if (storedSubjects) this.subjects = JSON.parse(storedSubjects);

      const storedPeriods = localStorage.getItem('educore_periods');
      if (storedPeriods) this.periods = JSON.parse(storedPeriods);

      const storedDiscounts = localStorage.getItem('educore_discounts');
      if (storedDiscounts) this.discounts = JSON.parse(storedDiscounts);

      const storedFeeHeads = localStorage.getItem('educore_fee_heads');
      if (storedFeeHeads) this.feeHeads = JSON.parse(storedFeeHeads);

      const storedStudents = localStorage.getItem('educore_students');
      if (storedStudents) {
        const parsedStudents: Student[] = JSON.parse(storedStudents);
        this.students = parsedStudents.map(st => ({
          ...st,
          portalLoginId: st.portalLoginId || st.admissionNumber,
          portalPassword: st.portalPassword || 'Student@2026'
        }));
      }

      const storedTx = localStorage.getItem('educore_transactions');
      if (storedTx) this.transactions = JSON.parse(storedTx);

      const storedAtt = localStorage.getItem('educore_attendance');
      if (storedAtt) this.attendance = JSON.parse(storedAtt);

      const storedExams = localStorage.getItem('educore_exams');
      if (storedExams) this.exams = JSON.parse(storedExams);

      const storedMarks = localStorage.getItem('educore_marks');
      if (storedMarks) this.marks = JSON.parse(storedMarks);

      const storedTimetable = localStorage.getItem('educore_timetable');
      if (storedTimetable) this.timetable = JSON.parse(storedTimetable);

      const storedNotices = localStorage.getItem('educore_notices');
      if (storedNotices) this.notices = JSON.parse(storedNotices);

      const storedArchives = localStorage.getItem('educore_session_archives');
      if (storedArchives) this.sessionArchives = JSON.parse(storedArchives);
    } catch {
      // Fallback to in-memory seeds on read error
    }
  }

  private saveToStorage() {
    if (!this.isBrowser()) return;
    try {
      localStorage.setItem('educore_institutions', JSON.stringify(this.institutions));
      localStorage.setItem('educore_users', JSON.stringify(this.users));
      localStorage.setItem('educore_saas_payments', JSON.stringify(this.saasPayments));
      localStorage.setItem('educore_demo_requests', JSON.stringify(this.demoRequests));
      localStorage.setItem('educore_classes', JSON.stringify(this.classes));
      localStorage.setItem('educore_teachers', JSON.stringify(this.teachers));
      localStorage.setItem('educore_subjects', JSON.stringify(this.subjects));
      localStorage.setItem('educore_periods', JSON.stringify(this.periods));
      localStorage.setItem('educore_discounts', JSON.stringify(this.discounts));
      localStorage.setItem('educore_fee_heads', JSON.stringify(this.feeHeads));
      localStorage.setItem('educore_students', JSON.stringify(this.students));
      localStorage.setItem('educore_transactions', JSON.stringify(this.transactions));
      localStorage.setItem('educore_attendance', JSON.stringify(this.attendance));
      localStorage.setItem('educore_exams', JSON.stringify(this.exams));
      localStorage.setItem('educore_marks', JSON.stringify(this.marks));
      localStorage.setItem('educore_timetable', JSON.stringify(this.timetable));
      localStorage.setItem('educore_notices', JSON.stringify(this.notices));
      localStorage.setItem('educore_session_archives', JSON.stringify(this.sessionArchives));
    } catch {
      // Ignore quota errors
    }
  }

  // --- Authentication & Credential Management (Strict Tenant Isolation) ---
  authenticate(
    identifier: string,
    password: string
  ): { success: boolean; user?: User; institution?: Institution; error?: string } {
    const cleanId = identifier.trim().toLowerCase();
    const user = this.users.find(
      u =>
        u.email.toLowerCase() === cleanId ||
        (u.loginId && u.loginId.toLowerCase() === cleanId)
    );

    if (!user || (user.password || '') !== password) {
      return { success: false, error: 'Invalid Login ID / Email or Password.' };
    }

    if (user.isActive === false) {
      return {
        success: false,
        error: 'This user account has been deactivated. Contact your institution administrator.'
      };
    }

    if (user.role === 'SUPER_ADMIN' || user.isSuperAdmin) {
      return { success: true, user };
    }

    const inst = user.institutionId
      ? this.getInstitutionById(user.institutionId)
      : user.institutionSlug
      ? this.getInstitutionBySlug(user.institutionSlug)
      : undefined;

    if (!inst) {
      return { success: false, error: 'No institution workspace linked to this account.' };
    }

    if (!inst.isActive || inst.subscription.status === 'EXPIRED') {
      return {
        success: false,
        error: `${inst.name} subscription is ${inst.subscription.status === 'EXPIRED' ? 'expired' : 'suspended'}. Call +91 8410617268 (ravikartikcomputers@gmail.com) for renewal.`
      };
    }

    return { success: true, user, institution: inst };
  }

  private toStudentPortalUser(student: Student, inst: Institution): User {
    return {
      id: `stu-${student.id}`,
      loginId: student.portalLoginId || student.admissionNumber,
      email: student.parentEmail || `${(student.portalLoginId || student.admissionNumber).toLowerCase()}@${inst.slug}.edu.in`,
      fullName: `${student.firstName} ${student.lastName}`,
      phone: student.parentPhone,
      role: 'STUDENT',
      institutionId: inst.id,
      institutionSlug: inst.slug,
      studentId: student.id,
      isActive: student.status !== 'INACTIVE'
    };
  }

  /**
   * Dedicated Student/Parent Portal Authentication:
   * Requires selecting the Institution first, then matching institute-managed Student User ID & Password.
   */
  authenticateStudent(
    institutionId: string,
    identifier: string,
    password: string
  ): { success: boolean; user?: User; institution?: Institution; student?: Student; error?: string } {
    if (!institutionId) {
      return { success: false, error: 'Please select your school or college first.' };
    }

    const inst = this.getInstitutionById(institutionId);
    if (!inst) {
      return { success: false, error: 'Selected institution was not found.' };
    }

    if (!inst.isActive || inst.subscription.status === 'EXPIRED') {
      return {
        success: false,
        error: `${inst.name} portal is currently unavailable. Please contact your institution office.`
      };
    }

    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId || !password) {
      return { success: false, error: 'Please enter both Student User ID and Password.' };
    }

    const matchesStudent = (s: Student) =>
      s.institutionId === inst.id &&
      (s.portalLoginId?.toLowerCase() === cleanId ||
        s.admissionNumber.toLowerCase() === cleanId ||
        s.rollNumber.toLowerCase() === cleanId);

    // 1. Check live session students
    let matchedStudent = this.students.find(matchesStudent);
    if (matchedStudent) {
      const expectedPassword = matchedStudent.portalPassword || 'Student@2026';
      if (expectedPassword !== password) {
        return { success: false, error: `Invalid Student User ID or Password for ${inst.name}.` };
      }
      if (matchedStudent.status === 'INACTIVE') {
        return { success: false, error: 'This student account is inactive. Contact your institution office.' };
      }
      this.viewingSessions[inst.id] = null;
      return {
        success: true,
        user: this.toStudentPortalUser(matchedStudent, inst),
        institution: inst,
        student: matchedStudent
      };
    }

    // 2. Check archived session students (in case institution rolled over year and old student signs in)
    for (const arch of this.sessionArchives) {
      if (arch.institutionId !== inst.id) continue;
      matchedStudent = arch.students.find(matchesStudent);
      if (matchedStudent) {
        const expectedPassword = matchedStudent.portalPassword || 'Student@2026';
        if (expectedPassword !== password) {
          return { success: false, error: `Invalid Student User ID or Password for ${inst.name}.` };
        }
        this.viewingSessions[inst.id] = arch.session;
        return {
          success: true,
          user: this.toStudentPortalUser(matchedStudent, inst),
          institution: inst,
          student: matchedStudent
        };
      }
    }

    // 3. Fallback to seeded STUDENT / PARENT user accounts scoped strictly to selected institution
    const linkedUser = this.users.find(
      u =>
        u.institutionId === inst.id &&
        (u.role === 'STUDENT' || u.role === 'PARENT') &&
        (u.email.toLowerCase() === cleanId || (u.loginId && u.loginId.toLowerCase() === cleanId))
    );
    if (linkedUser && (linkedUser.password || '') === password) {
      const portalUser: User = { ...linkedUser, role: 'STUDENT' };
      return { success: true, user: portalUser, institution: inst };
    }

    return {
      success: false,
      error: `Invalid Student User ID or Password for ${inst.name}. Check with your institute office if you need your credentials reset.`
    };
  }

  getAllUsers(): User[] {
    return this.users;
  }

  getUserById(id: string): User | undefined {
    const direct = this.users.find(u => u.id === id);
    if (direct) return direct;
    if (id.startsWith('stu-')) {
      const targetStudentId = id.slice(4);
      const liveStu = this.students.find(s => s.id === targetStudentId);
      if (liveStu) {
        const inst = this.getInstitutionById(liveStu.institutionId);
        if (inst) return this.toStudentPortalUser(liveStu, inst);
      }
      for (const arch of this.sessionArchives) {
        const archStu = arch.students.find(s => s.id === targetStudentId);
        if (archStu) {
          const inst = this.getInstitutionById(archStu.institutionId);
          if (inst) {
            this.viewingSessions[inst.id] = arch.session;
            return this.toStudentPortalUser(archStu, inst);
          }
        }
      }
    }
    return undefined;
  }

  getUsersByInstitution(institutionId: string): User[] {
    return this.users.filter(u => u.institutionId === institutionId);
  }

  createUserCredential(data: Omit<User, 'id'>): User {
    const newUser: User = {
      ...data,
      id: `u-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      isActive: data.isActive ?? true
    };
    this.users.push(newUser);
    this.saveToStorage();
    return newUser;
  }

  updateUserCredential(userId: string, updates: Partial<User>): User | undefined {
    const user = this.users.find(u => u.id === userId);
    if (user) {
      Object.assign(user, updates);
      this.saveToStorage();
    }
    return user;
  }

  // --- SaaS Subscription Management, Renewals & Payments (Platform Owner) ---
  updateInstitutionSubscription(
    institutionId: string,
    updates: Partial<Institution['subscription']> & { isActive?: boolean }
  ): Institution | undefined {
    const inst = this.institutions.find(i => i.id === institutionId);
    if (!inst) return undefined;

    const { isActive, ...subUpdates } = updates;
    Object.assign(inst.subscription, subUpdates);
    if (typeof isActive === 'boolean') {
      inst.isActive = isActive;
    }
    this.saveToStorage();
    return inst;
  }

  getSaasPayments(institutionId?: string): SaasSubscriptionPayment[] {
    if (!institutionId) return this.saasPayments;
    return this.saasPayments.filter(p => p.institutionId === institutionId);
  }

  recordSaasPaymentAndRenew(params: {
    institutionId: string;
    planName: Institution['subscription']['planName'];
    billingCycle: BillingCycle;
    amountPaise: number;
    paymentMode: PaymentMode;
    transactionRef?: string;
    studentLimit?: number;
    notes?: string;
    recordedBy: string;
  }): { payment: SaasSubscriptionPayment; institution: Institution } {
    const inst = this.institutions.find(i => i.id === params.institutionId);
    if (!inst) throw new Error('Institution not found');

    const monthsToAdd =
      params.billingCycle === 'ANNUAL'
        ? 12
        : params.billingCycle === 'HALF_YEARLY'
        ? 6
        : params.billingCycle === 'QUARTERLY'
        ? 3
        : 1;

    const today = new Date();
    const currentExpiry = inst.subscription.expiresAt ? new Date(inst.subscription.expiresAt) : today;
    const baseDate = currentExpiry > today ? currentExpiry : today;
    const newExpiryDate = new Date(baseDate);
    newExpiryDate.setMonth(newExpiryDate.getMonth() + monthsToAdd);
    const extendedUntil = newExpiryDate.toISOString().split('T')[0];

    const planMonthlyPrices: Record<Institution['subscription']['planName'], number> = {
      Starter: 49900,
      Standard: 99900,
      Professional: 199900,
      Enterprise: Math.round(params.amountPaise / monthsToAdd)
    };

    inst.subscription.planName = params.planName;
    inst.subscription.priceMonthlyPaise = planMonthlyPrices[params.planName] || inst.subscription.priceMonthlyPaise;
    if (params.studentLimit) inst.subscription.studentLimit = params.studentLimit;
    inst.subscription.status = 'ACTIVE';
    inst.subscription.expiresAt = extendedUntil;
    inst.isActive = true;

    const invoiceNumber = `SAAS-INV-${new Date().getFullYear()}-${String(this.saasPayments.length + 1).padStart(3, '0')}`;
    const payment: SaasSubscriptionPayment = {
      id: `sp-${Date.now()}`,
      invoiceNumber,
      institutionId: inst.id,
      institutionName: inst.name,
      planName: params.planName,
      billingCycle: params.billingCycle,
      amountPaise: params.amountPaise,
      paymentMode: params.paymentMode,
      transactionRef: params.transactionRef,
      paidOn: today.toISOString().split('T')[0],
      extendedUntil,
      recordedBy: params.recordedBy,
      notes: params.notes
    };

    this.saasPayments.unshift(payment);
    this.saveToStorage();
    return { payment, institution: inst };
  }

  // --- Website Demo Leads ---
  getDemoRequests(): DemoRequest[] {
    return this.demoRequests;
  }

  addDemoRequest(data: Omit<DemoRequest, 'id' | 'submittedAt' | 'status'>): DemoRequest {
    const req: DemoRequest = {
      ...data,
      id: `lead-${Date.now()}`,
      submittedAt: new Date().toISOString().split('T')[0],
      status: 'NEW'
    };
    this.demoRequests.unshift(req);
    this.saveToStorage();
    return req;
  }

  updateDemoRequestStatus(id: string, status: DemoRequest['status']): void {
    const req = this.demoRequests.find(r => r.id === id);
    if (req) {
      req.status = status;
      this.saveToStorage();
    }
  }

  // --- Institutions ---
  getInstitutions(): Institution[] {
    return this.institutions;
  }

  getInstitutionBySlug(slug: string): Institution | undefined {
    return this.institutions.find(i => i.slug.toLowerCase() === slug.toLowerCase());
  }

  getInstitutionById(id: string): Institution | undefined {
    return this.institutions.find(i => i.id === id);
  }

  createInstitution(data: Partial<Institution>): Institution {
    const newInst: Institution = {
      id: `inst-${Date.now()}`,
      slug: data.slug || `inst-${Date.now()}`,
      name: data.name || 'New Educational Institution',
      type: data.type || 'SCHOOL',
      contactEmail: data.contactEmail || 'contact@institution.in',
      contactPhone: data.contactPhone || '+91 99999 00000',
      address: data.address || { line1: 'Main Campus', city: 'Noida', state: 'UP', postalCode: '201301' },
      branding: data.branding || { primaryColor: '#1e40af', currencySymbol: '₹' },
      stats: {
        totalStudents: 0,
        activeStudents: 0,
        totalStaff: 0,
        todayCollectionPaise: 0,
        monthCollectionPaise: 0,
        outstandingDuesPaise: 0,
        attendanceTodayPercent: 0
      },
      subscription: data.subscription || {
        planName: 'Standard',
        priceMonthlyPaise: 99900,
        studentLimit: 750,
        status: 'ACTIVE',
        expiresAt: '2027-12-31'
      },
      academicSession: data.academicSession || '2026-2027',
      isActive: true,
      ...data
    };
    this.institutions.unshift(newInst);
    this.saveToStorage();
    return newInst;
  }

  toggleInstitutionStatus(id: string): Institution | undefined {
    const inst = this.institutions.find(i => i.id === id);
    if (inst) {
      inst.isActive = !inst.isActive;
      this.saveToStorage();
    }
    return inst;
  }

  updateInstitution(id: string, updates: Partial<Institution>): Institution | undefined {
    const inst = this.institutions.find(i => i.id === id);
    if (inst) {
      Object.assign(inst, {
        ...updates,
        address: updates.address ? { ...inst.address, ...updates.address } : inst.address,
        branding: updates.branding ? { ...inst.branding, ...updates.branding } : inst.branding,
      });
      this.saveToStorage();
    }
    return inst;
  }

  getSessionArchives(institutionId: string): SessionArchive[] {
    return this.sessionArchives.filter(a => a.institutionId === institutionId);
  }

  getViewingSession(institutionId: string): string | null {
    return this.viewingSessions[institutionId] || null;
  }

  setViewingSession(institutionId: string, session: string | null): void {
    const inst = this.getInstitutionById(institutionId);
    const activeSession = inst?.academicSession || '2026-2027';
    if (!session || session === activeSession) {
      this.viewingSessions[institutionId] = null;
    } else {
      this.viewingSessions[institutionId] = session;
    }
  }

  getActiveArchive(institutionId: string): SessionArchive | undefined {
    const vs = this.viewingSessions[institutionId];
    if (!vs) return undefined;
    return this.sessionArchives.find(a => a.institutionId === institutionId && a.session === vs);
  }

  isViewingArchive(institutionId: string): boolean {
    return Boolean(this.getActiveArchive(institutionId));
  }

  private ensureArchiveCollection<
    K extends 'students' | 'transactions' | 'attendance' | 'exams' | 'marks' | 'teachers' | 'classes' | 'subjects' | 'periods' | 'timetable' | 'feeHeads' | 'discounts'
  >(archive: SessionArchive, key: K): NonNullable<SessionArchive[K]> {
    if (!archive[key]) {
      const liveMap: Record<
        'students' | 'transactions' | 'attendance' | 'exams' | 'marks' | 'teachers' | 'classes' | 'subjects' | 'periods' | 'timetable' | 'feeHeads' | 'discounts',
        { institutionId: string }[]
      > = {
        students: this.students,
        transactions: this.transactions,
        attendance: this.attendance,
        exams: this.exams,
        marks: this.marks,
        teachers: this.teachers,
        classes: this.classes,
        subjects: this.subjects,
        periods: this.periods,
        timetable: this.timetable,
        feeHeads: this.feeHeads,
        discounts: this.discounts,
      };
      (archive as unknown as Record<string, unknown>)[key] = liveMap[key]
        .filter(item => item.institutionId === archive.institutionId)
        .map(item => ({ ...item }));
    }
    return archive[key] as NonNullable<SessionArchive[K]>;
  }

  private syncArchiveSummary(archive: SessionArchive): void {
    archive.archivedStudentsCount = archive.students.length;
    archive.totalCollectionPaise = archive.transactions.reduce((sum, tx) => sum + tx.amountPaise, 0);
    const inst = this.getInstitutionById(archive.institutionId);
    if (inst?.sessionHistory) {
      const histEntry = inst.sessionHistory.find(h => h.session === archive.session);
      if (histEntry) {
        histEntry.archivedStudentsCount = archive.archivedStudentsCount;
        histEntry.archivedCollectionPaise = archive.totalCollectionPaise;
      }
    }
  }

  private getTargetContext<
    T extends { institutionId: string },
    K extends 'students' | 'transactions' | 'attendance' | 'exams' | 'marks' | 'teachers' | 'classes' | 'subjects' | 'periods' | 'timetable' | 'feeHeads' | 'discounts'
  >(institutionId: string, liveArray: T[], key: K): { list: T[]; archive?: SessionArchive } {
    const arch = this.getActiveArchive(institutionId);
    if (arch) {
      return { list: this.ensureArchiveCollection(arch, key) as unknown as T[], archive: arch };
    }
    return { list: liveArray };
  }

  private getActiveArchives(): SessionArchive[] {
    return Object.keys(this.viewingSessions)
      .map(instId => this.getActiveArchive(instId))
      .filter((a): a is SessionArchive => Boolean(a));
  }

  private findRecordWithContext<
    T extends { id: string; institutionId: string },
    K extends 'students' | 'transactions' | 'attendance' | 'exams' | 'marks' | 'teachers' | 'classes' | 'subjects' | 'periods' | 'timetable' | 'feeHeads' | 'discounts'
  >(id: string, liveArray: T[], key: K): { item?: T; list: T[]; archive?: SessionArchive } {
    for (const arch of this.getActiveArchives()) {
      const col = this.ensureArchiveCollection(arch, key) as unknown as T[];
      const found = col.find(item => item.id === id);
      if (found) return { item: found, list: col, archive: arch };
    }
    const liveItem = liveArray.find(item => item.id === id);
    return { item: liveItem, list: liveArray };
  }

  /**
   * Financial & Academic Year Rollover:
   * - Preserves Teachers, Classes, Sections, Subjects, Periods, Timetable, Fee Heads & Discounts as-is
   * - Archives full snapshot (including teachers, classes, timetable, students, transactions, attendance, exams, marks)
   * - Clears active Students, Fee Transactions, Attendance, Exams & Marks so college starts empty for new year admissions
   */
  transitionAcademicSession(
    institutionId: string,
    nextSession: string
  ): { success: boolean; archive?: SessionArchive; institution?: Institution; error?: string } {
    const cleanNext = nextSession.trim();
    if (!cleanNext) {
      return { success: false, error: 'Please specify the new financial / academic year (e.g. 2027-2028).' };
    }

    const inst = this.getInstitutionById(institutionId);
    if (!inst) {
      return { success: false, error: 'Institution not found.' };
    }

    const currentSession = inst.academicSession || '2026-2027';
    if (cleanNext === currentSession) {
      return { success: false, error: `Already operating in financial / academic session ${currentSession}.` };
    }

    if (this.sessionArchives.some(a => a.institutionId === institutionId && a.session === cleanNext)) {
      return { success: false, error: `Session ${cleanNext} already exists in your archived history.` };
    }

    const oldStudents = this.students.filter(s => s.institutionId === institutionId).map(s => ({ ...s }));
    const oldTransactions = this.transactions.filter(t => t.institutionId === institutionId).map(t => ({ ...t }));
    const oldAttendance = this.attendance.filter(a => a.institutionId === institutionId).map(a => ({ ...a }));
    const oldExams = this.exams.filter(e => e.institutionId === institutionId).map(e => ({ ...e }));
    const oldMarks = this.marks.filter(m => m.institutionId === institutionId).map(m => ({ ...m }));

    const oldTeachers = this.teachers.filter(t => t.institutionId === institutionId).map(t => ({ ...t }));
    const oldClasses = this.classes
      .filter(c => c.institutionId === institutionId)
      .map(c => ({
        ...c,
        sections: c.sections.map(sec => ({ ...sec })),
        subjects: [...c.subjects]
      }));
    const oldSubjects = this.subjects
      .filter(s => s.institutionId === institutionId)
      .map(s => ({ ...s, classes: [...s.classes] }));
    const oldPeriods = this.periods.filter(p => p.institutionId === institutionId).map(p => ({ ...p }));
    const oldTimetable = this.timetable.filter(t => t.institutionId === institutionId).map(t => ({ ...t }));
    const oldFeeHeads = this.feeHeads.filter(f => f.institutionId === institutionId).map(f => ({ ...f }));
    const oldDiscounts = this.discounts.filter(d => d.institutionId === institutionId).map(d => ({ ...d }));

    const closedAt = new Date().toISOString().split('T')[0];
    const archivedStudentsCount = oldStudents.length;
    const totalCollectionPaise = oldTransactions.reduce((sum, tx) => sum + tx.amountPaise, 0);

    const archive: SessionArchive = {
      id: `arch-${Date.now()}`,
      institutionId,
      session: currentSession,
      closedAt,
      students: oldStudents,
      transactions: oldTransactions,
      attendance: oldAttendance,
      exams: oldExams,
      marks: oldMarks,
      teachers: oldTeachers,
      classes: oldClasses,
      subjects: oldSubjects,
      periods: oldPeriods,
      timetable: oldTimetable,
      feeHeads: oldFeeHeads,
      discounts: oldDiscounts,
      stats: { ...inst.stats },
      archivedStudentsCount,
      totalCollectionPaise
    };

    this.sessionArchives.unshift(archive);
    this.viewingSessions[institutionId] = null;

    // Clear student & session-specific academic/financial entries for fresh enrollment
    this.students = this.students.filter(s => s.institutionId !== institutionId);
    this.transactions = this.transactions.filter(t => t.institutionId !== institutionId);
    this.attendance = this.attendance.filter(a => a.institutionId !== institutionId);
    this.exams = this.exams.filter(e => e.institutionId !== institutionId);
    this.marks = this.marks.filter(m => m.institutionId !== institutionId);

    // Keep classes, sections, subjects, teachers, periods, timetable, fee heads & discounts intact; reset class enrollment counters to 0
    this.classes = this.classes.map(cls =>
      cls.institutionId === institutionId ? { ...cls, studentCount: 0 } : cls
    );

    const staffCount = this.teachers.filter(t => t.institutionId === institutionId).length;

    inst.academicSession = cleanNext;
    inst.sessionHistory = [
      ...(inst.sessionHistory || []),
      {
        session: currentSession,
        closedAt,
        archivedStudentsCount,
        archivedCollectionPaise: totalCollectionPaise
      }
    ];
    inst.stats = {
      totalStudents: 0,
      activeStudents: 0,
      totalStaff: staffCount,
      todayCollectionPaise: 0,
      monthCollectionPaise: 0,
      outstandingDuesPaise: 0,
      attendanceTodayPercent: 0
    };

    this.saveToStorage();
    return { success: true, archive, institution: inst };
  }

  // --- Teachers & Faculty Management ---
  getTeachers(institutionId: string): Teacher[] {
    const arch = this.getActiveArchive(institutionId);
    if (arch?.teachers) return arch.teachers;
    return this.teachers.filter(t => t.institutionId === institutionId);
  }

  getTeacherById(id: string): Teacher | undefined {
    return this.findRecordWithContext(id, this.teachers, 'teachers').item;
  }

  registerTeacher(data: Omit<Teacher, 'id'>): Teacher {
    const newTeacher: Teacher = {
      ...data,
      id: `t-${Date.now()}`
    };
    const { list, archive } = this.getTargetContext(data.institutionId, this.teachers, 'teachers');
    list.push(newTeacher);

    if (!archive) {
      const inst = this.getInstitutionById(data.institutionId);
      if (inst) {
        inst.stats.totalStaff += 1;
      }
    }

    this.saveToStorage();
    return newTeacher;
  }

  updateTeacher(id: string, updates: Partial<Teacher>): Teacher | undefined {
    const { item: teacher } = this.findRecordWithContext(id, this.teachers, 'teachers');
    if (teacher) {
      Object.assign(teacher, updates);
      this.saveToStorage();
    }
    return teacher;
  }

  deleteTeacher(id: string): boolean {
    const { item, list } = this.findRecordWithContext(id, this.teachers, 'teachers');
    if (item) {
      const index = list.findIndex(t => t.id === id);
      if (index >= 0) {
        list.splice(index, 1);
        this.saveToStorage();
        return true;
      }
    }
    return false;
  }

  // --- Classes & Sections Management ---
  getClasses(institutionId: string): AcademicClass[] {
    const arch = this.getActiveArchive(institutionId);
    if (arch?.classes) return arch.classes;
    return this.classes.filter(c => c.institutionId === institutionId);
  }

  getClassById(id: string): AcademicClass | undefined {
    return this.findRecordWithContext(id, this.classes, 'classes').item;
  }

  createClass(institutionId: string, name: string, sectionNames: string[] = ['Section A'], subjects: string[] = []): AcademicClass {
    const newSections: ClassSection[] = sectionNames.map((secName, idx) => ({
      id: `sec-${Date.now()}-${idx}`,
      name: secName,
      roomNumber: `Room ${100 + idx + 1}`,
      capacity: 40
    }));

    const newClass: AcademicClass = {
      id: `c-${Date.now()}`,
      institutionId,
      name,
      sections: newSections,
      subjects: subjects.length > 0 ? subjects : [],
      studentCount: 0
    };

    const { list } = this.getTargetContext(institutionId, this.classes, 'classes');
    list.push(newClass);
    this.saveToStorage();
    return newClass;
  }

  addSectionToClass(classId: string, sectionName: string, roomNumber: string = 'Room 101', capacity: number = 40, classTeacherName?: string): ClassSection | undefined {
    const { item: cls } = this.findRecordWithContext(classId, this.classes, 'classes');
    if (!cls) return undefined;

    const teacher = classTeacherName
      ? this.getTeachers(cls.institutionId).find(t => t.fullName === classTeacherName)
      : undefined;
    const newSection: ClassSection = {
      id: `sec-${Date.now()}`,
      name: sectionName,
      roomNumber,
      capacity,
      classTeacherId: teacher?.id,
      classTeacherName: teacher?.fullName || classTeacherName
    };

    cls.sections.push(newSection);
    this.saveToStorage();
    return newSection;
  }

  assignClassTeacher(classId: string, sectionId: string, teacherId: string, teacherName: string): boolean {
    const { item: cls } = this.findRecordWithContext(classId, this.classes, 'classes');
    if (!cls) return false;

    const sec = cls.sections.find(s => s.id === sectionId);
    if (!sec) return false;

    sec.classTeacherId = teacherId;
    sec.classTeacherName = teacherName;
    this.saveToStorage();
    return true;
  }

  deleteClass(classId: string): boolean {
    const { item, list } = this.findRecordWithContext(classId, this.classes, 'classes');
    if (item) {
      const index = list.findIndex(c => c.id === classId);
      if (index >= 0) {
        list.splice(index, 1);
        this.saveToStorage();
        return true;
      }
    }
    return false;
  }

  deleteSection(classId: string, sectionId: string): boolean {
    const { item: cls } = this.findRecordWithContext(classId, this.classes, 'classes');
    if (!cls) return false;

    const index = cls.sections.findIndex(s => s.id === sectionId);
    if (index >= 0) {
      cls.sections.splice(index, 1);
      this.saveToStorage();
      return true;
    }
    return false;
  }

  // --- Subjects Management ---
  getSubjects(institutionId: string): Subject[] {
    const arch = this.getActiveArchive(institutionId);
    if (arch?.subjects) return arch.subjects;
    return this.subjects.filter(s => s.institutionId === institutionId);
  }

  createSubject(institutionId: string, data: Omit<Subject, 'id' | 'institutionId'>): Subject {
    const newSubject: Subject = {
      ...data,
      id: `subj-${Date.now()}`,
      institutionId
    };
    const { list } = this.getTargetContext(institutionId, this.subjects, 'subjects');
    list.push(newSubject);

    // Sync subject name into matching classes' curriculum list
    if (data.classes && data.classes.length > 0) {
      this.getClasses(institutionId).forEach(cls => {
        if (data.classes.includes(cls.name) && !cls.subjects.includes(newSubject.name)) {
          cls.subjects.push(newSubject.name);
        }
      });
    }

    this.saveToStorage();
    return newSubject;
  }

  assignSubjectTeacher(subjectId: string, teacherId: string, teacherName: string): boolean {
    const { item: subj } = this.findRecordWithContext(subjectId, this.subjects, 'subjects');
    if (!subj) return false;

    subj.assignedTeacherId = teacherId;
    subj.assignedTeacherName = teacherName;
    this.saveToStorage();
    return true;
  }

  deleteSubject(subjectId: string): boolean {
    const { item: removed, list } = this.findRecordWithContext(subjectId, this.subjects, 'subjects');
    if (removed) {
      this.getClasses(removed.institutionId).forEach(cls => {
        cls.subjects = cls.subjects.filter(sName => sName !== removed.name);
      });
      const index = list.findIndex(s => s.id === subjectId);
      if (index >= 0) list.splice(index, 1);
      this.saveToStorage();
      return true;
    }
    return false;
  }

  removeSubjectFromClass(subjectId: string, className: string): boolean {
    const { item: subj, list } = this.findRecordWithContext(subjectId, this.subjects, 'subjects');
    if (!subj) return false;
    subj.classes = subj.classes.filter(c => c !== className);
    const cls = this.getClasses(subj.institutionId).find(c => c.name === className);
    if (cls) {
      cls.subjects = cls.subjects.filter(sName => sName !== subj.name);
    }
    if (subj.classes.length === 0) {
      const idx = list.findIndex(s => s.id === subjectId);
      if (idx >= 0) list.splice(idx, 1);
    }
    this.saveToStorage();
    return true;
  }

  // --- Customizable Periods (Dynamic Timetable Grid) ---
  getPeriods(institutionId: string): PeriodDefinition[] {
    const arch = this.getActiveArchive(institutionId);
    const list = arch?.periods || this.periods.filter(p => p.institutionId === institutionId);
    return [...list].sort((a, b) => a.periodNumber - b.periodNumber);
  }

  addPeriod(institutionId: string, data: Omit<PeriodDefinition, 'id' | 'institutionId'>): PeriodDefinition {
    const newPeriod: PeriodDefinition = {
      ...data,
      id: `p-${Date.now()}`,
      institutionId
    };
    const { list } = this.getTargetContext(institutionId, this.periods, 'periods');
    list.push(newPeriod);
    this.saveToStorage();
    return newPeriod;
  }

  updatePeriod(periodId: string, updates: Partial<Omit<PeriodDefinition, 'id' | 'institutionId'>>): PeriodDefinition | undefined {
    const { item: period, archive } = this.findRecordWithContext(periodId, this.periods, 'periods');
    if (!period) return undefined;

    const oldPeriodNumber = period.periodNumber;
    Object.assign(period, updates);

    const timetableList = archive ? this.ensureArchiveCollection(archive, 'timetable') : this.timetable;
    timetableList.forEach(slot => {
      if (slot.institutionId === period.institutionId && slot.periodNumber === oldPeriodNumber) {
        if (updates.periodNumber !== undefined) slot.periodNumber = updates.periodNumber;
        if (updates.timeRange !== undefined) slot.timeRange = updates.timeRange;
      }
    });

    this.saveToStorage();
    return period;
  }

  deletePeriod(periodId: string): boolean {
    const { item, list } = this.findRecordWithContext(periodId, this.periods, 'periods');
    if (item) {
      const index = list.findIndex(p => p.id === periodId);
      if (index >= 0) {
        list.splice(index, 1);
        this.saveToStorage();
        return true;
      }
    }
    return false;
  }

  // --- Customizable Fee Heads ---
  getFeeHeads(institutionId: string): FeeHeadConfig[] {
    const arch = this.getActiveArchive(institutionId);
    if (arch?.feeHeads) return arch.feeHeads;
    return this.feeHeads.filter(f => f.institutionId === institutionId);
  }

  createFeeHead(institutionId: string, data: Omit<FeeHeadConfig, 'id' | 'institutionId'>): FeeHeadConfig {
    const newHead: FeeHeadConfig = {
      ...data,
      id: `fh-${Date.now()}`,
      institutionId
    };
    const { list } = this.getTargetContext(institutionId, this.feeHeads, 'feeHeads');
    list.push(newHead);
    this.saveToStorage();
    return newHead;
  }

  deleteFeeHead(id: string): boolean {
    const { item, list } = this.findRecordWithContext(id, this.feeHeads, 'feeHeads');
    if (item) {
      const index = list.findIndex(f => f.id === id);
      if (index >= 0) {
        list.splice(index, 1);
        this.saveToStorage();
        return true;
      }
    }
    return false;
  }

  // --- Customizable Fee Discounts & Scholarships ---
  getDiscountRules(institutionId: string): DiscountRule[] {
    const arch = this.getActiveArchive(institutionId);
    if (arch?.discounts) return arch.discounts;
    return this.discounts.filter(d => d.institutionId === institutionId);
  }

  createDiscountRule(institutionId: string, data: Omit<DiscountRule, 'id' | 'institutionId'>): DiscountRule {
    const newDiscount: DiscountRule = {
      ...data,
      id: `disc-${Date.now()}`,
      institutionId
    };
    const { list } = this.getTargetContext(institutionId, this.discounts, 'discounts');
    list.push(newDiscount);
    this.saveToStorage();
    return newDiscount;
  }

  deleteDiscountRule(id: string): boolean {
    const { item, list } = this.findRecordWithContext(id, this.discounts, 'discounts');
    if (item) {
      const index = list.findIndex(d => d.id === id);
      if (index >= 0) {
        list.splice(index, 1);
        this.saveToStorage();
        return true;
      }
    }
    return false;
  }

  calculateDiscount(ruleId: string, originalAmountPaise: number): number {
    const { item: rule } = this.findRecordWithContext(ruleId, this.discounts, 'discounts');
    if (!rule || !rule.isActive) return 0;

    if (rule.type === 'PERCENTAGE') {
      return Math.round((originalAmountPaise * rule.value) / 100);
    } else {
      const fixedPaise = Math.round(rule.value * 100);
      return Math.min(originalAmountPaise, fixedPaise);
    }
  }

  // --- Students ---
  getStudents(institutionId: string): Student[] {
    const arch = this.getActiveArchive(institutionId);
    if (arch) return arch.students;
    return this.students.filter(s => s.institutionId === institutionId);
  }

  getStudentById(id: string): Student | undefined {
    return this.findRecordWithContext(id, this.students, 'students').item;
  }

  addStudent(student: Omit<Student, 'id'>): Student {
    const newStudent: Student = {
      ...student,
      id: `s-${Date.now()}`,
      portalLoginId: student.portalLoginId?.trim() || student.admissionNumber,
      portalPassword: student.portalPassword || 'Student@2026'
    };
    const { list, archive } = this.getTargetContext(student.institutionId, this.students, 'students');
    list.unshift(newStudent);

    if (archive) {
      this.syncArchiveSummary(archive);
    } else {
      const inst = this.getInstitutionById(student.institutionId);
      if (inst) {
        inst.stats.totalStudents += 1;
        inst.stats.activeStudents += 1;
        inst.stats.outstandingDuesPaise += newStudent.balanceFeePaise;
      }
    }

    this.saveToStorage();
    return newStudent;
  }

  updateStudentPortalCredentials(
    studentId: string,
    portalLoginId: string,
    portalPassword: string
  ): { success: boolean; student?: Student; error?: string } {
    const cleanLogin = portalLoginId.trim();
    if (!cleanLogin) {
      return { success: false, error: 'Student User ID cannot be empty.' };
    }
    if (!portalPassword || portalPassword.length < 4) {
      return { success: false, error: 'Password must be at least 4 characters long.' };
    }

    const { item: student, list } = this.findRecordWithContext(studentId, this.students, 'students');
    if (!student) {
      return { success: false, error: 'Student record not found.' };
    }

    const duplicate = list.find(
      s =>
        s.id !== student.id &&
        s.institutionId === student.institutionId &&
        (s.portalLoginId || s.admissionNumber).toLowerCase() === cleanLogin.toLowerCase()
    );
    if (duplicate) {
      return {
        success: false,
        error: `User ID "${cleanLogin}" is already assigned to ${duplicate.firstName} ${duplicate.lastName}.`
      };
    }

    student.portalLoginId = cleanLogin;
    student.portalPassword = portalPassword;
    this.saveToStorage();
    return { success: true, student };
  }

  updateStudent(id: string, updates: Partial<Student>): Student | undefined {
    const { item: student, archive } = this.findRecordWithContext(id, this.students, 'students');
    if (student) {
      Object.assign(student, updates);
      if (archive) this.syncArchiveSummary(archive);
      this.saveToStorage();
    }
    return student;
  }

  // --- Fees & Transactions (Zero Floating-Point Money Arithmetic) ---
  getTransactions(institutionId: string): FeeTransaction[] {
    const arch = this.getActiveArchive(institutionId);
    if (arch) return arch.transactions;
    return this.transactions.filter(t => t.institutionId === institutionId);
  }

  recordPayment(params: {
    institutionId: string;
    studentId: string;
    amountPaise: number;
    paymentMode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'CARD';
    transactionRef?: string;
    chequeNumber?: string;
    bankName?: string;
    collectedBy: string;
    headBreakdown?: { headName: string; amountPaise: number }[];
  }): { transaction: FeeTransaction; student: Student } {
    const { list: studentList, archive } = this.getTargetContext(params.institutionId, this.students, 'students');
    const student = studentList.find(s => s.id === params.studentId);
    if (!student) throw new Error('Student not found');
    if (params.amountPaise <= 0) throw new Error('Payment amount must be greater than zero');

    const actualPaid = Math.min(params.amountPaise, student.balanceFeePaise);
    student.paidFeePaise += actualPaid;
    student.balanceFeePaise -= actualPaid;

    const inst = this.getInstitutionById(params.institutionId);
    const receiptPrefix = inst?.slug?.toUpperCase() || 'RCP';
    const receiptNumber = `RCP-${receiptPrefix}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newTx: FeeTransaction = {
      id: `tx-${Date.now()}`,
      receiptNumber,
      institutionId: params.institutionId,
      studentId: student.id,
      studentName: `${student.firstName} ${student.lastName}`,
      rollNumber: student.rollNumber,
      className: student.className,
      amountPaise: actualPaid,
      paymentMode: params.paymentMode,
      transactionRef: params.transactionRef,
      chequeNumber: params.chequeNumber,
      bankName: params.bankName,
      collectedBy: params.collectedBy,
      timestamp: new Date().toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      status: 'PAID',
      items: params.headBreakdown || [
        { headName: 'Tuition & Academic Installment', amountPaise: actualPaid }
      ]
    };

    const { list: txList } = this.getTargetContext(params.institutionId, this.transactions, 'transactions');
    txList.unshift(newTx);

    if (archive) {
      this.syncArchiveSummary(archive);
    } else if (inst) {
      inst.stats.todayCollectionPaise += actualPaid;
      inst.stats.monthCollectionPaise += actualPaid;
      inst.stats.outstandingDuesPaise = Math.max(0, inst.stats.outstandingDuesPaise - actualPaid);
    }

    this.saveToStorage();
    return { transaction: newTx, student };
  }

  // --- Attendance ---
  getAttendance(institutionId: string, date?: string, className?: string): AttendanceRecord[] {
    const arch = this.getActiveArchive(institutionId);
    const source = arch ? arch.attendance : this.attendance;
    return source.filter(a => {
      if (a.institutionId !== institutionId) return false;
      if (date && a.date !== date) return false;
      if (className && a.className !== className) return false;
      return true;
    });
  }

  markAttendance(records: Omit<AttendanceRecord, 'id'>[]): void {
    for (const rec of records) {
      const { list } = this.getTargetContext(rec.institutionId, this.attendance, 'attendance');
      const existing = list.find(
        a => a.institutionId === rec.institutionId && a.studentId === rec.studentId && a.date === rec.date
      );
      if (existing) {
        existing.status = rec.status;
        existing.recordedBy = rec.recordedBy;
      } else {
        list.unshift({ ...rec, id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 6)}` });
      }
    }
    this.saveToStorage();
  }

  // --- Exams & Marks ---
  getExams(institutionId: string): Examination[] {
    const arch = this.getActiveArchive(institutionId);
    if (arch) return arch.exams;
    return this.exams.filter(e => e.institutionId === institutionId);
  }

  createExam(institutionId: string, data: Omit<Examination, 'id' | 'institutionId'>): Examination {
    const newExam: Examination = {
      ...data,
      id: `ex-${Date.now()}`,
      institutionId
    };
    const { list } = this.getTargetContext(institutionId, this.exams, 'exams');
    list.unshift(newExam);
    this.saveToStorage();
    return newExam;
  }

  deleteExam(examId: string): boolean {
    const { item, list } = this.findRecordWithContext(examId, this.exams, 'exams');
    if (item) {
      const index = list.findIndex(e => e.id === examId);
      if (index >= 0) {
        list.splice(index, 1);
        this.saveToStorage();
        return true;
      }
    }
    return false;
  }

  getMarks(institutionId: string, examId?: string, studentId?: string): ExamMark[] {
    const arch = this.getActiveArchive(institutionId);
    const source = arch ? arch.marks : this.marks;
    return source.filter(m => {
      if (m.institutionId !== institutionId) return false;
      if (examId && m.examId !== examId) return false;
      if (studentId && m.studentId !== studentId) return false;
      return true;
    });
  }

  saveMarks(newMarks: Omit<ExamMark, 'id'>[]): void {
    for (const mark of newMarks) {
      const percentage = mark.maxMarks > 0 ? (mark.marksObtained / mark.maxMarks) * 100 : 0;
      const { grade, isPass } = calculateGrade(percentage);
      const passedThreshold = mark.marksObtained >= mark.passMarks && isPass;
      const computedMark: ExamMark = {
        ...mark,
        id: `m-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        grade,
        status: passedThreshold ? 'PASS' : 'FAIL'
      };

      const { list } = this.getTargetContext(mark.institutionId, this.marks, 'marks');
      const existingIndex = list.findIndex(
        m => m.institutionId === mark.institutionId && m.examId === mark.examId && m.studentId === mark.studentId && m.subjectName === mark.subjectName
      );
      if (existingIndex >= 0) {
        list[existingIndex] = computedMark;
      } else {
        list.push(computedMark);
      }
    }
    this.saveToStorage();
  }

  getStudentReportCard(studentId: string, examId: string): ReportCard | null {
    const student = this.getStudentById(studentId);
    if (!student) return null;
    const inst = this.getInstitutionById(student.institutionId);
    if (!inst) return null;
    const arch = this.getActiveArchive(student.institutionId);
    const examsSource = arch ? arch.exams : this.exams;
    const marksSource = arch ? arch.marks : this.marks;
    const exam = examsSource.find(e => e.id === examId);
    if (!exam) return null;

    const studentMarks = marksSource.filter(m => m.studentId === studentId && m.examId === examId);
    if (studentMarks.length === 0) return null;

    let totalMax = 0;
    let totalObtained = 0;
    const subjectScores = studentMarks.map(m => {
      totalMax += m.maxMarks;
      totalObtained += m.marksObtained;
      return {
        subject: m.subjectName,
        maxMarks: m.maxMarks,
        passMarks: m.passMarks,
        obtainedMarks: m.marksObtained,
        grade: m.grade
      };
    });

    const percentage = Number(((totalObtained / totalMax) * 100).toFixed(2));
    const { grade: overallGrade } = calculateGrade(percentage);

    return {
      student,
      institution: inst,
      examName: exam.name,
      academicYear: arch ? arch.session : (inst.academicSession || '2026-2027'),
      subjectScores,
      totalMax,
      totalObtained,
      percentage,
      overallGrade,
      rank: 1,
      attendancePercent: student.attendancePercent,
      teacherRemarks: 'Excellent analytical mindset and consistent performance. Keep it up!',
      principalRemarks: 'Promoted with Distinction.'
    };
  }

  // --- Timetable with Automatic Conflict Detection ---
  getTimetable(institutionId: string, className?: string, sectionName?: string): TimetableSlot[] {
    const arch = this.getActiveArchive(institutionId);
    const source = arch?.timetable || this.timetable;
    return source.filter(t => {
      if (t.institutionId !== institutionId) return false;
      if (className && t.className !== className) return false;
      if (sectionName) {
        const slotSec = t.sectionName || 'Section A';
        if (slotSec !== sectionName) return false;
      }
      return true;
    });
  }

  addTimetableSlot(slot: Omit<TimetableSlot, 'id'>): { success: boolean; conflictError?: string; slot?: TimetableSlot } {
    const { list: ttList } = this.getTargetContext(slot.institutionId, this.timetable, 'timetable');
    const isSameCohort = (t: TimetableSlot) =>
      t.className === slot.className &&
      (t.sectionName || '') === (slot.sectionName || '');

    // 1. Conflict Check: Is teacher already teaching in another class/section at this same day & period?
    if (slot.teacherName && slot.teacherName !== '-') {
      const teacherConflict = ttList.find(
        t => t.institutionId === slot.institutionId &&
             t.dayOfWeek === slot.dayOfWeek &&
             t.periodNumber === slot.periodNumber &&
             t.teacherName === slot.teacherName &&
             !isSameCohort(t)
      );
      if (teacherConflict) {
        const targetLabel = teacherConflict.sectionName
          ? `${teacherConflict.className} (${teacherConflict.sectionName})`
          : teacherConflict.className;
        return {
          success: false,
          conflictError: `Teacher Conflict: ${slot.teacherName} is already assigned to ${targetLabel} in Period ${slot.periodNumber} (${slot.dayOfWeek})!`
        };
      }
    }

    // 2. Conflict Check: Is room already booked for another class/section at this same day & period?
    if (slot.roomNumber && slot.roomNumber !== '-') {
      const roomConflict = ttList.find(
        t => t.institutionId === slot.institutionId &&
             t.dayOfWeek === slot.dayOfWeek &&
             t.periodNumber === slot.periodNumber &&
             t.roomNumber === slot.roomNumber &&
             !isSameCohort(t)
      );
      if (roomConflict) {
        const targetLabel = roomConflict.sectionName
          ? `${roomConflict.className} (${roomConflict.sectionName})`
          : roomConflict.className;
        return {
          success: false,
          conflictError: `Room Conflict: Room ${slot.roomNumber} is already occupied by ${targetLabel} in Period ${slot.periodNumber} (${slot.dayOfWeek})!`
        };
      }
    }

    const newSlot: TimetableSlot = { ...slot, id: `tt-${Date.now()}` };
    ttList.push(newSlot);
    this.saveToStorage();
    return { success: true, slot: newSlot };
  }

  deleteTimetableSlot(slotId: string): boolean {
    const { item, list } = this.findRecordWithContext(slotId, this.timetable, 'timetable');
    if (item) {
      const index = list.findIndex(t => t.id === slotId);
      if (index >= 0) {
        list.splice(index, 1);
        this.saveToStorage();
        return true;
      }
    }
    return false;
  }

  // --- Server Hydration (Neon PostgreSQL Source of Truth) ---
  hydrateFromServerWorkspace(workspace: {
    institution: Institution;
    activeSession?: string;
    sessionArchives?: SessionArchive[];
    teachers?: Teacher[];
    classes?: AcademicClass[];
    subjects?: Subject[];
    feeHeads?: FeeHeadConfig[];
    discountRules?: DiscountRule[];
    students?: Student[];
    transactions?: FeeTransaction[];
    attendance?: AttendanceRecord[];
    exams?: Examination[];
    marks?: ExamMark[];
    periods?: PeriodDefinition[];
    timetable?: TimetableSlot[];
    notices?: Notice[];
  }) {
    const inst = workspace.institution;
    const idx = this.institutions.findIndex(i => i.id === inst.id);
    if (idx >= 0) {
      this.institutions[idx] = { ...inst };
    } else {
      this.institutions.push({ ...inst });
    }

    const replaceTenantRows = <T extends { institutionId: string }>(arr: T[], incoming?: T[]): T[] => {
      if (!incoming) return arr;
      return [...incoming, ...arr.filter(item => item.institutionId !== inst.id)];
    };

    if (workspace.activeSession && workspace.activeSession !== inst.academicSession) {
      this.viewingSessions[inst.id] = workspace.activeSession;
    } else {
      this.viewingSessions[inst.id] = null;
    }

    this.teachers = replaceTenantRows(this.teachers, workspace.teachers);
    this.classes = replaceTenantRows(this.classes, workspace.classes);
    this.subjects = replaceTenantRows(this.subjects, workspace.subjects);
    this.feeHeads = replaceTenantRows(this.feeHeads, workspace.feeHeads);
    this.discounts = replaceTenantRows(this.discounts, workspace.discountRules);
    this.students = replaceTenantRows(this.students, workspace.students);
    this.transactions = replaceTenantRows(this.transactions, workspace.transactions);
    this.attendance = replaceTenantRows(this.attendance, workspace.attendance);
    this.exams = replaceTenantRows(this.exams, workspace.exams);
    this.marks = replaceTenantRows(this.marks, workspace.marks);
    this.periods = replaceTenantRows(this.periods, workspace.periods);
    this.timetable = replaceTenantRows(this.timetable, workspace.timetable);
    this.notices = replaceTenantRows(this.notices, workspace.notices);
    this.sessionArchives = replaceTenantRows(this.sessionArchives, workspace.sessionArchives);
  }

  // --- Notices ---
  getNotices(institutionId: string): Notice[] {
    return this.notices.filter(n => n.institutionId === institutionId);
  }

  addNotice(notice: Omit<Notice, 'id'>): Notice {
    const newNotice: Notice = { ...notice, id: `n-${Date.now()}` };
    this.notices.unshift(newNotice);
    this.saveToStorage();
    return newNotice;
  }
}

export const erpStore = new ErpDataStore();

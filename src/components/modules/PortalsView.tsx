'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { FeeTransaction } from '@/types/erp.types';
import { formatINR, calculateGrade } from '@/lib/finance';
import {
  GraduationCap,
  UserCheck,
  Wallet,
  FileText,
  Printer,
  Clock,
  CheckCircle2,
  BellRing,
  KeyRound
} from 'lucide-react';

interface PortalsViewProps {
  onOpenPaymentModal: (studentId: string) => void;
  onOpenReceiptModal: (tx: FeeTransaction) => void;
  setActiveTab: (tab: string) => void;
}

export const PortalsView: React.FC<PortalsViewProps> = ({
  onOpenPaymentModal,
  onOpenReceiptModal,
  setActiveTab
}) => {
  const { currentInstitution, currentUser } = useAuth();
  const isStudentOrParent =
    currentUser?.role === 'STUDENT' || currentUser?.role === 'PARENT';

  const [portalMode, setPortalMode] = useState<'STUDENT' | 'TEACHER'>(
    currentUser?.role === 'TEACHER' ? 'TEACHER' : 'STUDENT'
  );

  const students = erpStore.getStudents(currentInstitution.id);
  const teachers = erpStore.getTeachers(currentInstitution.id);
  const transactions = erpStore.getTransactions(currentInstitution.id);
  const notices = erpStore.getNotices(currentInstitution.id);
  const exams = erpStore.getExams(currentInstitution.id);

  // If authenticated as a specific student, bind strictly to their record
  const lockedStudent = isStudentOrParent
    ? students.find(
        s =>
          (currentUser?.studentId && s.id === currentUser.studentId) ||
          `${s.firstName} ${s.lastName}`.toLowerCase() === (currentUser?.fullName || '').toLowerCase()
      ) || students[0]
    : undefined;

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    lockedStudent?.id || students[0]?.id || ''
  );

  const activeStudent = isStudentOrParent
    ? lockedStudent
    : students.find(s => s.id === selectedStudentId) || students[0];

  const primaryTeacher = teachers[0];

  const studentTransactions = activeStudent
    ? transactions.filter(t => t.studentId === activeStudent.id)
    : [];
  const timetable = activeStudent
    ? erpStore.getTimetable(
        currentInstitution.id,
        activeStudent.className,
        activeStudent.sectionName
      )
    : [];
  const studentMarks = activeStudent
    ? erpStore.getMarks(currentInstitution.id, undefined, activeStudent.id)
    : [];

  const totalMax = studentMarks.reduce((s, m) => s + m.maxMarks, 0);
  const totalObtained = studentMarks.reduce((s, m) => s + m.marksObtained, 0);
  const overallPercent = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(1)) : null;
  const overallGrade = overallPercent !== null ? calculateGrade(overallPercent).grade : null;

  const studentExams = activeStudent
    ? exams.filter(e => {
        const classMatch = !e.className || e.className === 'ALL' || e.className === activeStudent.className;
        const sectionMatch = !e.sectionName || e.sectionName === 'ALL' || e.sectionName === activeStudent.sectionName;
        return classMatch && sectionMatch;
      })
    : exams;

  const visibleNotices = notices.filter(
    n => n.target === 'ALL' || n.target === 'STUDENTS' || n.target === 'PARENTS'
  );

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Role-Appropriate Switcher (Unified Student & Parent Portal) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold font-headline text-slate-900">
              {portalMode === 'STUDENT'
                ? 'Student & Parent Unified Portal'
                : 'Faculty & Teacher Portal'}
            </h1>
            <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-800 rounded-full">
              Mobile Responsive
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {currentInstitution.name} •{' '}
            {portalMode === 'STUDENT'
              ? 'Single unified view for attendance, fees, receipts, timetable, results & notices'
              : 'Faculty teaching schedule, attendance marking & exam grading'}
          </p>
        </div>

        {/* Staff / Admin Preview Toggle (Hidden for Student accounts) */}
        {!isStudentOrParent && (
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setPortalMode('STUDENT')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
                portalMode === 'STUDENT'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Student &amp; Parent View</span>
            </button>
            <button
              onClick={() => setPortalMode('TEACHER')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
                portalMode === 'TEACHER'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Teacher View</span>
            </button>
          </div>
        )}
      </div>

      {/* =========================================================================
          2. UNIFIED STUDENT & PARENT PORTAL VIEW
         ========================================================================= */}
      {portalMode === 'STUDENT' && !activeStudent && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-10 text-center text-xs text-slate-400">
          No students enrolled yet in {currentInstitution.name}. Enroll a student first to access the Student &amp; Parent Portal.
        </div>
      )}

      {portalMode === 'STUDENT' && activeStudent && (
        <div className="space-y-6">
          {/* Admin / Staff Student Selector Bar (Hidden for logged-in student) */}
          {!isStudentOrParent && students.length > 0 && (
            <div className="bg-slate-900 text-white p-4 rounded-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-semibold text-slate-300">Preview Student Account:</span>
                <select
                  value={activeStudent.id}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-semibold focus:outline-none"
                >
                  {students.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      {stu.firstName} {stu.lastName} ({stu.className} • ID: {stu.portalLoginId || stu.admissionNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div className="text-[11px] text-slate-300 flex items-center gap-1.5 font-mono">
                <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                <span>Login ID: {activeStudent.portalLoginId || activeStudent.admissionNumber}</span>
              </div>
            </div>
          )}

          {/* Unified Student & Guardian Profile Header */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-emerald-700 text-white font-bold flex items-center justify-center text-base shrink-0">
                {activeStudent.firstName[0]}{activeStudent.lastName[0]}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 font-headline">
                  {activeStudent.firstName} {activeStudent.lastName}
                </h2>
                <p className="text-xs text-slate-500 font-mono">
                  {activeStudent.className} ({activeStudent.sectionName}) • Roll No: {activeStudent.rollNumber} • Adm: {activeStudent.admissionNumber}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Parent / Guardian: <strong className="text-slate-700">{activeStudent.parentName}</strong> ({activeStudent.parentPhone})
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full font-bold bg-blue-50 text-blue-800 border border-blue-200 font-mono">
                User ID: {activeStudent.portalLoginId || activeStudent.admissionNumber}
              </span>
              <span className="px-2.5 py-1 rounded-full font-bold bg-emerald-100 text-emerald-800">
                Attendance: {activeStudent.attendancePercent}%
              </span>
            </div>
          </div>

          {/* 3 KPI Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Attendance Turnout</span>
              <div className="mt-2 text-2xl font-bold font-headline text-emerald-700">
                {activeStudent.attendancePercent}%
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {activeStudent.attendancePercent >= 75 ? 'Good regular attendance standing' : 'Attendance below 75% threshold'}
              </p>
            </div>

            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Pending Fee Balance</span>
              <div className="mt-2 text-2xl font-bold font-headline font-mono text-amber-700">
                {formatINR(activeStudent.balanceFeePaise)}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Paid {formatINR(activeStudent.paidFeePaise)} of {formatINR(activeStudent.totalFeePaise)}
              </p>
              {activeStudent.balanceFeePaise > 0 ? (
                !isStudentOrParent ? (
                  <button
                    onClick={() => onOpenPaymentModal(activeStudent.id)}
                    className="mt-2 w-full py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-600 shadow-xs flex items-center justify-center gap-1"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Record Fee Payment</span>
                  </button>
                ) : (
                  <p className="text-[11px] text-amber-700 font-medium mt-1.5">
                    Please pay pending balance at the institute fee counter / UPI desk.
                  </p>
                )
              ) : (
                <span className="mt-2 text-xs font-semibold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> All Term Fees Fully Cleared
                </span>
              )}
            </div>

            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Academic Report &amp; Grades</span>
              <div className="mt-2 text-2xl font-bold font-headline text-blue-700">
                {overallGrade ? `Grade ${overallGrade} (${overallPercent}%)` : 'No Marks Yet'}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {studentMarks.length > 0
                  ? `${studentMarks.length} subject evaluations recorded`
                  : 'Results will appear once published by teachers'}
              </p>
            </div>
          </div>

          {/* Timetable & Academic Results / Exams */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs text-xs space-y-3">
              <h3 className="font-bold text-slate-900 text-sm font-headline flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>Class Schedule ({activeStudent.className} — {activeStudent.sectionName})</span>
              </h3>
              <div className="space-y-2">
                {timetable.length === 0 ? (
                  <p className="text-slate-400 py-4 text-center">
                    No timetable slots scheduled yet for {activeStudent.className}.
                  </p>
                ) : (
                  timetable.filter(s => !s.isBreak).slice(0, 6).map((s) => (
                    <div key={s.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-900">{s.subject} <span className="text-[10px] font-semibold text-slate-400">({s.dayOfWeek})</span></p>
                        <p className="text-[11px] text-slate-500">{s.teacherName} • Room {s.roomNumber}</p>
                      </div>
                      <span className="font-mono text-[11px] text-blue-700 font-semibold">{s.timeRange}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs text-xs space-y-3">
              <h3 className="font-bold text-slate-900 text-sm font-headline flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>Exam Marks &amp; Upcoming Schedule</span>
              </h3>
              {studentMarks.length > 0 ? (
                <div className="space-y-2">
                  {studentMarks.map((m) => (
                    <div key={m.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-900">{m.subjectName}</p>
                        <p className="text-[10px] text-slate-500">Passing: {m.passMarks}/{m.maxMarks}</p>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-bold text-slate-900">{m.marksObtained}/{m.maxMarks}</span>
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-bold text-[10px]">
                          {m.grade}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : studentExams.length === 0 ? (
                <p className="text-slate-400 py-4 text-center">No upcoming examinations scheduled yet for {activeStudent.className}.</p>
              ) : (
                <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-lg space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900">{studentExams[0].name}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-200 text-emerald-900">
                      {activeStudent.balanceFeePaise === 0 ? 'Eligible (Fee Cleared)' : 'Active Enrollment'}
                    </span>
                  </div>
                  <p className="text-slate-600 text-[11px]">Exam dates: {studentExams[0].startDate} to {studentExams[0].endDate}</p>
                </div>
              )}
            </div>
          </div>

          {/* Payment History & Receipts */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 text-xs">
            <h3 className="text-sm font-bold text-slate-900 font-headline mb-3">
              Fee Payment History &amp; Downloadable Receipts
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Receipt No</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Amount (INR)</th>
                    <th className="py-2.5 px-3">Mode</th>
                    <th className="py-2.5 px-3 text-center">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {studentTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-slate-400">
                        No payment receipts recorded yet.
                      </td>
                    </tr>
                  ) : (
                    studentTransactions.map(tx => (
                      <tr key={tx.id} className={`hover:bg-slate-50/80 ${tx.status === 'REVERSED' ? 'opacity-65 bg-rose-50/30' : ''}`}>
                        <td className="py-3 px-3 font-mono font-bold text-blue-700">{tx.receiptNumber}</td>
                        <td className="py-3 px-3 text-slate-500">{tx.timestamp}</td>
                        <td className={`py-3 px-3 text-right font-mono font-bold ${tx.status === 'REVERSED' ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                          {formatINR(tx.amountPaise)}
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800">
                            {tx.paymentMode}
                          </span>
                          {tx.status === 'REVERSED' && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">
                              REVERSED
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => onOpenReceiptModal(tx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
                          >
                            <Printer className="w-3 h-3" />
                            <span>View Receipt</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Campus Notices & Circulars */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 text-xs">
            <h3 className="text-sm font-bold text-slate-900 font-headline mb-3 flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-600" />
              <span>Notices &amp; Campus Circulars</span>
            </h3>
            {visibleNotices.length === 0 ? (
              <p className="text-slate-400 text-center py-4">No notices published yet.</p>
            ) : (
              <div className="space-y-2.5">
                {visibleNotices.map(n => (
                  <div key={n.id} className="p-3 bg-slate-50 border-l-3 border-blue-600 rounded-r-lg">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{n.title}</span>
                      <span className="text-[10px] text-slate-500 font-mono">{n.date}</span>
                    </div>
                    <p className="text-slate-600 mt-1">{n.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          3. FACULTY / TEACHER PORTAL VIEW (Staff Only)
         ========================================================================= */}
      {!isStudentOrParent && portalMode === 'TEACHER' && !primaryTeacher && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-10 text-center text-xs text-slate-400">
          No teachers registered yet in {currentInstitution.name}. Register a teacher first in Faculty &amp; Teachers.
        </div>
      )}
      {!isStudentOrParent && portalMode === 'TEACHER' && primaryTeacher && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-indigo-700 text-white font-bold flex items-center justify-center text-base">
                {primaryTeacher.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 font-headline">{primaryTeacher.fullName}</h2>
                <p className="text-xs text-slate-500">{primaryTeacher.designation} • Dept of {primaryTeacher.department}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab('attendance')}
                className="px-3.5 py-1.5 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-600 shadow-xs"
              >
                Mark Attendance
              </button>
              <button
                onClick={() => setActiveTab('exams')}
                className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-600 shadow-xs"
              >
                Enter Marks
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900 text-sm font-headline">My Assigned Subjects &amp; Classes</h3>
              <div className="space-y-2">
                {primaryTeacher.assignedSubjects.length === 0 ? (
                  <p className="text-slate-400 py-4 text-center">No subjects assigned to this teacher yet.</p>
                ) : (
                  primaryTeacher.assignedSubjects.map((subjName, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-900">{subjName}</p>
                        <p className="text-[11px] text-slate-500">{primaryTeacher.assignedClasses.join(', ') || 'All Cohorts'}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                        Active Cohort
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900 text-sm font-headline">Faculty Announcements &amp; Circulars</h3>
              <div className="space-y-2">
                {notices.length === 0 ? (
                  <p className="text-slate-400 py-4 text-center">No announcements posted yet.</p>
                ) : (
                  notices.map(n => (
                    <div key={n.id} className="p-2.5 bg-slate-50 border-l-2 border-blue-600 rounded-r-lg">
                      <p className="font-bold text-slate-900">{n.title}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">{n.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { FeeTransaction } from '@/types/erp.types';
import { formatINR } from '@/lib/finance';
import { FinancialYearModal } from '@/components/modals/FinancialYearModal';
import { 
  Users, 
  Wallet, 
  AlertCircle, 
  CheckCircle2, 
  ArrowUpRight, 
  Printer, 
  Calendar, 
  Plus, 
  Send, 
  UserCheck,
  Layers,
  BookOpen,
  Clock,
  Sparkles,
  Trash2,
  Loader2
} from 'lucide-react';

interface InstitutionAdminDashboardProps {
  onOpenAdmissionModal: () => void;
  onOpenPaymentModal: (studentId?: string) => void;
  onOpenReceiptModal: (tx: FeeTransaction) => void;
  setActiveTab: (tab: string) => void;
}

export const InstitutionAdminDashboard: React.FC<InstitutionAdminDashboardProps> = ({
  onOpenAdmissionModal,
  onOpenPaymentModal,
  onOpenReceiptModal,
  setActiveTab
}) => {
  const { currentInstitution, currentUser, viewingSession, switchViewingSession, refreshInstitution } = useAuth();
  const [filterMode, setFilterMode] = useState<string>('ALL');
  const [isFyModalOpen, setIsFyModalOpen] = useState(false);
  const [reversingTxId, setReversingTxId] = useState<string | null>(null);
  const [, setLocalTick] = useState(0);

  const isViewingArchive = Boolean(viewingSession);

  const students = erpStore.getStudents(currentInstitution.id);
  const classes = erpStore.getClasses(currentInstitution.id);
  const teachers = erpStore.getTeachers(currentInstitution.id);
  const subjects = erpStore.getSubjects(currentInstitution.id);
  const transactions = erpStore.getTransactions(currentInstitution.id);
  const paidTransactions = transactions.filter(tx => tx.status !== 'REVERSED');
  const notices = erpStore.getNotices(currentInstitution.id);
  const exams = erpStore.getExams(currentInstitution.id);
  const attendanceRecords = erpStore.getAttendance(currentInstitution.id);

  const handleReversePayment = async (tx: FeeTransaction) => {
    if (reversingTxId || tx.status === 'REVERSED') return;
    if (
      !confirm(
        `Delete / reverse collected fee receipt ${tx.receiptNumber} (${formatINR(tx.amountPaise)}) for ${tx.studentName}?\n\nThis will restore their pending fee balance and mark the receipt as REVERSED.`
      )
    ) {
      return;
    }
    setReversingTxId(tx.id);
    try {
      const res = await fetch('/api/erp/fees/reverse', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          paymentId: tx.id,
          reversalType: 'REVERSAL',
          reason: 'Deleted / reversed from Dashboard',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not reverse fee collection.');
        return;
      }
      await refreshInstitution();
    } finally {
      setReversingTxId(null);
    }
  };

  const isCleanSandbox =
    currentInstitution.slug === 'clean-sandbox' ||
    currentInstitution.id.startsWith('inst-');

  const useLiveCounts =
    isCleanSandbox ||
    isViewingArchive ||
    (currentInstitution.sessionHistory && currentInstitution.sessionHistory.length > 0);

  // Real-time calculated KPIs (no hardcoded numbers on custom/clean or rolled-over tenants)
  const totalStudentsCount = useLiveCounts
    ? students.length
    : currentInstitution.stats.totalStudents;

  const todayCollectionPaise = useLiveCounts
    ? paidTransactions.reduce((sum, tx) => sum + tx.amountPaise, 0)
    : currentInstitution.stats.todayCollectionPaise;

  const outstandingDuesPaise = useLiveCounts
    ? students.reduce((sum, s) => sum + s.balanceFeePaise, 0)
    : currentInstitution.stats.outstandingDuesPaise;

  const pendingAccountsCount = useLiveCounts
    ? students.filter(s => s.balanceFeePaise > 0).length
    : 86;

  // Payment mode split
  const totalTxPaise = paidTransactions.reduce((sum, tx) => sum + tx.amountPaise, 0);
  const upiPaise = paidTransactions.filter(t => t.paymentMode === 'UPI').reduce((s, t) => s + t.amountPaise, 0);
  const upiPercent = totalTxPaise > 0 ? Math.round((upiPaise / totalTxPaise) * 100) : 0;
  const cashPercent = totalTxPaise > 0 ? 100 - upiPercent : 0;

  // Attendance summary
  const presentTodayCount = attendanceRecords.filter(a => a.status === 'PRESENT' || a.status === 'LATE').length;
  const absentTodayCount = attendanceRecords.filter(a => a.status === 'ABSENT').length;
  const attendanceTodayPercent = useLiveCounts
    ? (attendanceRecords.length > 0 ? Math.round((presentTodayCount / attendanceRecords.length) * 1000) / 10 : 0)
    : currentInstitution.stats.attendanceTodayPercent;

  // Class turnout data
  const classTurnoutList = classes.map(cls => {
    const clsStudents = students.filter(s => s.className === cls.name);
    const totalCount = useLiveCounts ? clsStudents.length : (clsStudents.length || cls.studentCount);
    const clsAtt = attendanceRecords.filter(a => a.className === cls.name);
    let rate = 0;
    let presentStr = '0/0';
    if (clsAtt.length > 0) {
      const pres = clsAtt.filter(a => a.status === 'PRESENT' || a.status === 'LATE').length;
      rate = Math.round((pres / clsAtt.length) * 100);
      presentStr = `${pres}/${clsAtt.length}`;
    } else if (!useLiveCounts && totalCount > 0) {
      rate = 94;
      presentStr = `${Math.round(totalCount * 0.94)}/${totalCount}`;
    } else if (totalCount > 0) {
      presentStr = `0/${totalCount}`;
    }
    return { name: cls.name, rate, present: presentStr, hasStudents: totalCount > 0 };
  });

  const filteredTransactions = transactions.filter(tx => {
    if (filterMode === 'ALL') return true;
    return tx.paymentMode === filterMode;
  });

  const canManageSession =
    !isViewingArchive &&
    (currentUser?.role === 'INSTITUTION_ADMIN' || currentUser?.role === 'PRINCIPAL');

  const activeSession = viewingSession || currentInstitution.academicSession || '2026-2027';

  const showOnboardingChecklist =
    !isViewingArchive &&
    isCleanSandbox &&
    (teachers.length === 0 || classes.length === 0 || subjects.length === 0 || students.length === 0);

  return (
    <div className="space-y-6">
      {/* 1. Page Header & Quick Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-slate-900 font-headline">
              Welcome back, {currentUser?.fullName || 'Administrator'}
            </h1>
            <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
              isViewingArchive
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}>
              {isViewingArchive ? `Financial Year ${activeSession}` : 'Live Session'}
            </span>
            {isCleanSandbox && (
              <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-100 text-blue-800 rounded-full">
                Clean Sandbox Mode
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {currentInstitution.name} • {currentInstitution.affiliationBoard || currentInstitution.type} • Financial &amp; Academic Session {activeSession}
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {isViewingArchive ? (
            <button
              onClick={() => switchViewingSession(null)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors shadow-xs"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Return to {currentInstitution.academicSession || '2026-2027'}</span>
            </button>
          ) : canManageSession && (
            <button
              onClick={() => setIsFyModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200"
              title="Start a new financial / academic year while keeping teachers, classes & timetable intact"
            >
              <Calendar className="w-3.5 h-3.5 text-blue-700" />
              <span>Change Financial Year</span>
            </button>
          )}
          <button
            onClick={onOpenAdmissionModal}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-600 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>+ New Admission</span>
          </button>
          <button
            onClick={() => onOpenPaymentModal()}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-600 transition-colors shadow-xs"
          >
            <Wallet className="w-4 h-4" />
            <span>₹ Collect Fee</span>
          </button>
          <button
            onClick={() => setActiveTab('notices')}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200"
          >
            <Send className="w-3.5 h-3.5" />
            <span>📢 Send Notice</span>
          </button>
        </div>
      </div>

      {/* Onboarding Setup Checklist for Clean / Newly Provisioned Tenants */}
      {showOnboardingChecklist && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-700" />
              <h2 className="text-sm font-bold text-slate-900 font-headline">
                Institution Setup Checklist (Start Adding Manually)
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-blue-700">
              {teachers.length} Teachers • {classes.length} Classes • {subjects.length} Subjects • {students.length} Students
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <button
              onClick={() => setActiveTab('teachers')}
              className={`p-3 rounded-lg border text-left transition-colors ${
                teachers.length > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-white border-slate-200 hover:border-blue-400'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>1. Register Teachers</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">{teachers.length} registered</p>
            </button>

            <button
              onClick={() => setActiveTab('classes')}
              className={`p-3 rounded-lg border text-left transition-colors ${
                classes.length > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-white border-slate-200 hover:border-blue-400'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>2. Classes & Sections</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">{classes.length} classes created</p>
            </button>

            <button
              onClick={() => setActiveTab('classes')}
              className={`p-3 rounded-lg border text-left transition-colors ${
                subjects.length > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-white border-slate-200 hover:border-blue-400'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                <span>3. Add Subjects</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">{subjects.length} subjects added</p>
            </button>

            <button
              onClick={() => setActiveTab('timetable')}
              className="p-3 rounded-lg border bg-white border-slate-200 hover:border-blue-400 text-left transition-colors"
            >
              <div className="font-bold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                <span>4. Timetable Periods</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">{erpStore.getPeriods(currentInstitution.id).length} periods set</p>
            </button>

            <button
              onClick={onOpenAdmissionModal}
              className={`p-3 rounded-lg border text-left transition-colors ${
                students.length > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-white border-slate-200 hover:border-blue-400'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                <span>5. Enroll Students</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">{students.length} enrolled</p>
            </button>
          </div>
        </div>
      )}

      {/* 2. Top 4 High-Impact KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Active Students */}
        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Active Students</span>
            <div className="p-2 bg-blue-50 text-blue-700 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-headline text-slate-900">
              {totalStudentsCount.toLocaleString()}
            </span>
            {totalStudentsCount > 0 && !isCleanSandbox && (
              <span className="text-xs font-semibold text-emerald-600 flex items-center">
                <ArrowUpRight className="w-3 h-3" /> +32 this mo
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Across {classes.length} classes & {teachers.length} faculty
          </p>
        </div>

        {/* Card 2: Today's Fee Collection */}
        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total / Today's Fee Collection</span>
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2 flex-wrap">
            <span className="text-2xl font-bold font-headline font-mono text-slate-900">
              {formatINR(todayCollectionPaise)}
            </span>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              {totalTxPaise > 0 ? `UPI ${upiPercent}% / Other ${cashPercent}%` : 'No collections yet'}
            </span>
          </div>
          <div className="mt-2 w-full bg-slate-100 rounded-full h-1.5 overflow-hidden flex">
            {totalTxPaise > 0 && (
              <>
                <div className="bg-emerald-600 h-full" style={{ width: `${upiPercent}%` }} />
                <div className="bg-blue-600 h-full" style={{ width: `${cashPercent}%` }} />
              </>
            )}
          </div>
        </div>

        {/* Card 3: Total Outstanding Dues */}
        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Outstanding Dues</span>
            <div className="p-2 bg-amber-50 text-amber-700 rounded-lg">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-headline font-mono text-amber-700">
              {formatINR(outstandingDuesPaise)}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Across {pendingAccountsCount} pending accounts •{' '}
            <button onClick={() => setActiveTab('fees')} className="text-blue-600 hover:underline">
              View Ledger
            </button>
          </p>
        </div>

        {/* Card 4: Today's Attendance Rate */}
        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Today's Attendance Rate</span>
            <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-headline text-slate-900">
              {attendanceTodayPercent}%
            </span>
            <span className="text-xs font-medium text-emerald-600">
              {attendanceTodayPercent >= 90 ? 'High Turnout' : attendanceTodayPercent > 0 ? 'Recorded' : 'Not marked yet'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {useLiveCounts
              ? `${presentTodayCount} Present • ${absentTodayCount} Absent`
              : '1,181 Present • 67 Absent'}
          </p>
        </div>
      </div>

      {/* 3. Main Content Grid (Two-Column Layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Recent Fee Transactions Ledger (8 Cols) */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-xs p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-headline">Recent Fee Transactions</h2>
              <p className="text-xs text-slate-500">Real-time collections with instant receipt verification</p>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
              {(['ALL', 'UPI', 'CASH'] as string[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setFilterMode(mode)}
                  className={`px-3 py-1 rounded-md transition-all ${
                    filterMode === mode
                      ? 'bg-white text-slate-900 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Receipt No</th>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Cohort</th>
                  <th className="py-2.5 px-3 text-right">Amount (INR)</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3">Time</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No fee transactions recorded yet for {currentInstitution.name}.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr key={tx.id} className={`transition-colors ${tx.status === 'REVERSED' ? 'bg-rose-50/40 opacity-75' : 'hover:bg-slate-50/80'}`}>
                      <td className="py-3 px-3 font-mono font-bold text-blue-700">
                        {tx.receiptNumber}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-900">{tx.studentName}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{tx.rollNumber}</p>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {tx.className}
                      </td>
                      <td className={`py-3 px-3 text-right font-mono font-bold ${tx.status === 'REVERSED' ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                        {formatINR(tx.amountPaise)}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                          tx.paymentMode === 'UPI' ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {tx.paymentMode}
                        </span>
                        {tx.status === 'REVERSED' && (
                          <span className="ml-1 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">
                            REVERSED
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-500 text-[11px]">
                        {tx.timestamp}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onOpenReceiptModal(tx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Receipt</span>
                          </button>
                          {tx.status !== 'REVERSED' && (
                            <button
                              onClick={() => handleReversePayment(tx)}
                              disabled={Boolean(reversingTxId)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 rounded-md transition-colors"
                              title="Delete / reverse collected fee"
                            >
                              {reversingTxId === tx.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Auxiliary Widgets (4 Cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Class-wise Attendance Turnout */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm font-headline">Class Turnout Today</h3>
              <button onClick={() => setActiveTab('attendance')} className="text-xs font-semibold text-blue-600 hover:underline">
                View All
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {classTurnoutList.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400">
                  No classes configured yet.{' '}
                  <button onClick={() => setActiveTab('classes')} className="text-blue-600 font-semibold hover:underline">
                    Add Class
                  </button>
                </div>
              ) : (
                classTurnoutList.slice(0, 5).map((item, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{item.name}</span>
                      <span className="font-bold text-slate-900">{item.rate}% ({item.present})</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${item.rate >= 95 ? 'bg-emerald-600' : 'bg-blue-600'}`}
                        style={{ width: `${item.rate}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Upcoming Examination Schedule */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm font-headline">Upcoming Examinations</h3>
              <button onClick={() => setActiveTab('exams')} className="text-xs font-semibold text-blue-600 hover:underline">
                Manage Exams
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {exams.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400">
                  No examinations scheduled yet.{' '}
                  <button onClick={() => setActiveTab('exams')} className="text-blue-600 font-semibold hover:underline">
                    Create Exam
                  </button>
                </div>
              ) : (
                exams.map((ex) => (
                  <div key={ex.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{ex.name}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                        {ex.type.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-slate-500 text-[11px] flex items-center gap-1.5">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      <span>{ex.startDate} to {ex.endDate}</span>
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Administrative Notice Board */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm font-headline">Notice Board</h3>
              <button onClick={() => setActiveTab('notices')} className="text-xs font-semibold text-blue-600 hover:underline">
                Create
              </button>
            </div>
            <div className="mt-3 space-y-2.5">
              {notices.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400">
                  No announcements published yet.
                </div>
              ) : (
                notices.slice(0, 2).map((n) => (
                  <div key={n.id} className="p-2.5 border-l-3 border-blue-600 bg-blue-50/50 rounded-r-lg text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{n.title}</span>
                      <span className="text-[10px] text-slate-400">{n.date}</span>
                    </div>
                    <p className="text-slate-600 text-[11px] mt-1 line-clamp-2">{n.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <FinancialYearModal
        isOpen={isFyModalOpen}
        onClose={() => setIsFyModalOpen(false)}
        institution={currentInstitution}
        onSuccess={() => {
          refreshInstitution();
          setLocalTick(t => t + 1);
        }}
      />
    </div>
  );
};

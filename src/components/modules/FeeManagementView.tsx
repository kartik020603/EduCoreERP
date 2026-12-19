'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { FeeTransaction, Student, DiscountRule, FeeHeadConfig } from '@/types/erp.types';
import { formatINR } from '@/lib/finance';
import { 
  Wallet, 
  TrendingUp, 
  AlertCircle, 
  Printer, 
  Search, 
  Plus, 
  CheckCircle2, 
  Layers, 
  Send,
  CreditCard,
  Building,
  Tag,
  Percent,
  Trash2,
  X,
  Sparkles,
  Loader2
} from 'lucide-react';

interface FeeManagementViewProps {
  onOpenPaymentModal: (studentId?: string) => void;
  onOpenReceiptModal: (tx: FeeTransaction) => void;
}

export const FeeManagementView: React.FC<FeeManagementViewProps> = ({
  onOpenPaymentModal,
  onOpenReceiptModal
}) => {
  const { currentInstitution, refreshInstitution } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'DUES' | 'TRANSACTIONS' | 'STRUCTURE' | 'DISCOUNTS'>('DUES');
  const [searchTerm, setSearchTerm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reversingTxId, setReversingTxId] = useState<string | null>(null);

  // Synced store data
  const students = erpStore.getStudents(currentInstitution.id);
  const transactions = erpStore.getTransactions(currentInstitution.id);
  const [discounts, setDiscounts] = useState<DiscountRule[]>(() => erpStore.getDiscountRules(currentInstitution.id));
  const [feeHeads, setFeeHeads] = useState<FeeHeadConfig[]>(() => erpStore.getFeeHeads(currentInstitution.id));

  // Modal state for Fee Head creation
  const [isCreateFeeHeadOpen, setIsCreateFeeHeadOpen] = useState(false);
  const [headName, setHeadName] = useState('');
  const [headFrequency, setHeadFrequency] = useState<FeeHeadConfig['frequency']>('Monthly');
  const [headAmount, setHeadAmount] = useState('');
  const [headDescription, setHeadDescription] = useState('');

  // Modal state for Discount Rule creation
  const [isCreateDiscountOpen, setIsCreateDiscountOpen] = useState(false);
  const [discountName, setDiscountName] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED_AMOUNT'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState<number>(20);
  const [discountApplicableTo, setDiscountApplicableTo] = useState<'ALL' | 'TUITION_FEE' | 'ADMISSION_FEE'>('ALL');
  const [discountDescription, setDiscountDescription] = useState('');

  const refreshDiscounts = () => {
    setDiscounts(erpStore.getDiscountRules(currentInstitution.id));
  };

  const refreshFeeHeads = () => {
    setFeeHeads(erpStore.getFeeHeads(currentInstitution.id));
  };

  const handleCreateFeeHead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !headName.trim() || !headAmount) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/fees', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'CREATE_FEE_HEAD',
          name: headName.trim(),
          frequency: headFrequency,
          amountRupees: Number(headAmount),
          description: headDescription.trim() || `${headFrequency} fee charge`,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not create fee head.');
        return;
      }

      await refreshInstitution();
      refreshFeeHeads();
      setIsCreateFeeHeadOpen(false);
      setHeadName('');
      setHeadAmount('');
      setHeadDescription('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteFeeHead = async (id: string, name: string) => {
    if (isSubmitting) return;
    if (confirm(`Delete fee head "${name}"?`)) {
      setIsSubmitting(true);
      try {
        await fetch('/api/erp/fees', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            institutionId: currentInstitution.id,
            action: 'DELETE_FEE_HEAD',
            id,
          }),
        });
        await refreshInstitution();
        refreshFeeHeads();
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !discountName.trim() || !discountCode.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/fees', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: currentInstitution.id,
          action: 'CREATE_DISCOUNT_RULE',
          name: discountName.trim(),
          code: discountCode.trim().toUpperCase(),
          type: discountType,
          value: Number(discountValue),
          applicableTo: discountApplicableTo,
          description: discountDescription.trim() || `${discountValue}${discountType === 'PERCENTAGE' ? '%' : '₹'} discount for qualifying students`,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not create discount rule.');
        return;
      }

      await refreshInstitution();
      refreshDiscounts();
      setIsCreateDiscountOpen(false);

      // Reset form
      setDiscountName('');
      setDiscountCode('');
      setDiscountValue(20);
      setDiscountDescription('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteDiscount = async (id: string, name: string) => {
    if (isSubmitting) return;
    if (confirm(`Delete discount rule "${name}"?`)) {
      setIsSubmitting(true);
      try {
        await fetch('/api/erp/fees', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            institutionId: currentInstitution.id,
            action: 'DELETE_DISCOUNT_RULE',
            id,
          }),
        });
        await refreshInstitution();
        refreshDiscounts();
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleReversePayment = async (tx: FeeTransaction) => {
    if (reversingTxId || isSubmitting || tx.status === 'REVERSED') return;
    if (
      !confirm(
        `Delete / reverse collected fee receipt ${tx.receiptNumber} (${formatINR(tx.amountPaise)}) for ${tx.studentName}?\n\nThis will deduct ${formatINR(tx.amountPaise)} from their paid amount, restore their pending balance, and mark the receipt as REVERSED.`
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
          reason: 'Deleted / reversed from Fee Ledger',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not reverse collected fee.');
        return;
      }
      await refreshInstitution();
    } finally {
      setReversingTxId(null);
    }
  };

  // Students with pending dues
  const studentsWithDues = students.filter(s => s.balanceFeePaise > 0);
  const paidTransactions = transactions.filter(t => t.status !== 'REVERSED');
  const isCleanSandbox =
    currentInstitution.slug === 'clean-sandbox' ||
    currentInstitution.id.startsWith('inst-');
  const useLiveCounts =
    isCleanSandbox ||
    erpStore.isViewingArchive(currentInstitution.id) ||
    Boolean(currentInstitution.sessionHistory && currentInstitution.sessionHistory.length > 0);

  const todayCollection = useLiveCounts
    ? paidTransactions.reduce((sum, t) => sum + t.amountPaise, 0)
    : currentInstitution.stats.todayCollectionPaise;
  const monthCollection = useLiveCounts
    ? todayCollection
    : currentInstitution.stats.monthCollectionPaise;
  const outstandingDues = useLiveCounts
    ? students.reduce((sum, s) => sum + s.balanceFeePaise, 0)
    : currentInstitution.stats.outstandingDuesPaise;

  const totalBilledPaise = students.reduce((sum, s) => sum + s.totalFeePaise, 0);
  const totalPaidPaise = students.reduce((sum, s) => sum + s.paidFeePaise, 0);
  const collectionEfficiency =
    totalBilledPaise > 0
      ? Math.round((totalPaidPaise / totalBilledPaise) * 1000) / 10
      : useLiveCounts
      ? 0
      : 92.8;

  const filteredDues = studentsWithDues.filter(s => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return s.firstName.toLowerCase().includes(q) || s.lastName.toLowerCase().includes(q) || s.rollNumber.toLowerCase().includes(q);
  });

  const filteredTransactions = transactions.filter(t => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return t.receiptNumber.toLowerCase().includes(q) || t.studentName.toLowerCase().includes(q) || t.rollNumber.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl font-bold font-headline text-slate-900">Fee Management & Financial Ledgers</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Bank-grade integer paise precision • Real-time collections, dues tracking, customizable discount rules & receipts
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeSubTab === 'DISCOUNTS' ? (
            <button
              onClick={() => setIsCreateDiscountOpen(true)}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>+ Create Discount Rule</span>
            </button>
          ) : activeSubTab === 'STRUCTURE' ? (
            <button
              onClick={() => setIsCreateFeeHeadOpen(true)}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add Fee Head</span>
            </button>
          ) : (
            <button
              onClick={() => onOpenPaymentModal()}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-600 transition-colors shadow-xs"
            >
              <Wallet className="w-4 h-4" />
              <span>+ Collect Fee Payment</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Top Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Today's Collections</span>
          <div className="mt-2 text-2xl font-bold font-headline font-mono text-emerald-700">
            {formatINR(todayCollection)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Cash, UPI & Bank settlements</p>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Month to Date (MTD)</span>
          <div className="mt-2 text-2xl font-bold font-headline font-mono text-slate-900">
            {formatINR(monthCollection)}
          </div>
          <p className="text-[11px] text-emerald-600 mt-1 font-semibold">
            {monthCollection > 0 ? 'Active collections' : 'No collections recorded yet'}
          </p>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Outstanding Student Dues</span>
          <div className="mt-2 text-2xl font-bold font-headline font-mono text-amber-700">
            {formatINR(outstandingDues)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">{studentsWithDues.length} pending student accounts</p>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Collection Efficiency</span>
          <div className="mt-2 text-2xl font-bold font-headline text-blue-700">
            {collectionEfficiency}%
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Target 95% by quarter end</p>
        </div>
      </div>

      {/* 3. Sub Tabs & Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 text-xs">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg font-semibold">
            <button
              onClick={() => setActiveSubTab('DUES')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                activeSubTab === 'DUES' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pending Dues Ledger ({studentsWithDues.length})
            </button>
            <button
              onClick={() => setActiveSubTab('TRANSACTIONS')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                activeSubTab === 'TRANSACTIONS' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Payment History & Receipts ({paidTransactions.length})
            </button>
            <button
              onClick={() => setActiveSubTab('STRUCTURE')}
              className={`px-3 py-1.5 rounded-md transition-all ${
                activeSubTab === 'STRUCTURE' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fee Heads & Rates
            </button>
            <button
              onClick={() => setActiveSubTab('DISCOUNTS')}
              className={`px-3 py-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                activeSubTab === 'DISCOUNTS' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Discounts & Scholarships ({discounts.length})</span>
            </button>
          </div>

          {activeSubTab !== 'DISCOUNTS' && (
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search student, receipt #..."
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 text-xs text-slate-900"
              />
            </div>
          )}
        </div>

        {/* Tab 1: Pending Dues Ledger */}
        {activeSubTab === 'DUES' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Roll No</th>
                  <th className="py-2.5 px-3">Class / Cohort</th>
                  <th className="py-2.5 px-3">Parent Contact</th>
                  <th className="py-2.5 px-3 text-right">Total Billed</th>
                  <th className="py-2.5 px-3 text-right">Already Paid</th>
                  <th className="py-2.5 px-3 text-right">Pending Balance</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDues.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No pending student fee dues for {currentInstitution.name}.
                    </td>
                  </tr>
                ) : (
                  filteredDues.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-3 font-bold text-slate-900">{s.firstName} {s.lastName}</td>
                    <td className="py-3 px-3 font-mono text-slate-600">{s.rollNumber}</td>
                    <td className="py-3 px-3 text-slate-700">{s.className}</td>
                    <td className="py-3 px-3 text-slate-600">{s.parentPhone}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700">{formatINR(s.totalFeePaise)}</td>
                    <td className="py-3 px-3 text-right font-mono text-emerald-700 font-semibold">{formatINR(s.paidFeePaise)}</td>
                    <td className="py-3 px-3 text-right font-mono text-amber-700 font-bold">{formatINR(s.balanceFeePaise)}</td>
                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => onOpenPaymentModal(s.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors"
                      >
                        <CreditCard className="w-3 h-3" />
                        <span>Collect</span>
                      </button>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Payment History & Receipts */}
        {activeSubTab === 'TRANSACTIONS' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Receipt #</th>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3 text-right">Amount Paid</th>
                  <th className="py-2.5 px-3">Mode & Ref</th>
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Collected By</th>
                  <th className="py-2.5 px-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No fee transactions or receipts generated yet.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className={`transition-colors ${
                      tx.status === 'REVERSED' ? 'bg-rose-50/40 opacity-75' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-3 font-mono font-bold text-blue-700">{tx.receiptNumber}</td>
                    <td className="py-3 px-3 font-semibold text-slate-900">{tx.studentName}</td>
                    <td className="py-3 px-3 text-slate-700">{tx.className}</td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-bold ${
                        tx.status === 'REVERSED' ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {formatINR(tx.amountPaise)}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        tx.paymentMode === 'UPI' ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {tx.paymentMode} {tx.transactionRef ? `• ${tx.transactionRef.slice(0, 10)}...` : ''}
                      </span>
                      {tx.status === 'REVERSED' && (
                        <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                          REVERSED
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-500 font-mono text-[11px]">{tx.timestamp}</td>
                    <td className="py-3 px-3 text-slate-600">{tx.collectedBy}</td>
                    <td className="py-3 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => onOpenReceiptModal(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                        >
                          <Printer className="w-3 h-3" />
                          <span>Print</span>
                        </button>
                        {tx.status !== 'REVERSED' ? (
                          <button
                            onClick={() => handleReversePayment(tx)}
                            disabled={Boolean(reversingTxId) || isSubmitting}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 rounded-md transition-colors"
                            title="Delete / reverse collected fee payment"
                          >
                            {reversingTxId === tx.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                            <span>{reversingTxId === tx.id ? 'Reversing...' : 'Delete'}</span>
                          </button>
                        ) : (
                          <span className="px-2 py-1 text-[10px] font-semibold text-rose-600 bg-rose-50 rounded-md border border-rose-100">
                            Voided
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: Fee Heads & Structure Overview */}
        {activeSubTab === 'STRUCTURE' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 font-headline">Configured Fee Heads & Academic Rates</h3>
              <button
                onClick={() => setIsCreateFeeHeadOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Fee Head</span>
              </button>
            </div>
            {feeHeads.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                No fee heads configured yet for {currentInstitution.name}. Click <strong>+ Add Fee Head</strong> to define Tuition, Exam, Admission, Lab, or Transport fee heads.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                {feeHeads.map((head) => (
                  <div key={head.id} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1 relative group">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{head.name}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                          {head.frequency}
                        </span>
                        <button
                          onClick={() => handleDeleteFeeHead(head.id, head.name)}
                          className="text-slate-300 hover:text-rose-600 transition-colors"
                          title="Delete Fee Head"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="font-mono font-bold text-blue-900">
                      ₹{head.amountRupees.toLocaleString('en-IN')} / {head.frequency}
                    </p>
                    <p className="text-[11px] text-slate-500">{head.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Customizable Discounts & Scholarships */}
        {activeSubTab === 'DISCOUNTS' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-blue-50/60 p-4 rounded-xl border border-blue-100">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-600 text-white rounded-lg">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">
                    Customizable Fee Discounts & Scholarships
                  </h3>
                  <p className="text-xs text-slate-600">
                    Self-service discount management for schools & coachings (Sibling / Double Student, Merit Scholarships, Staff Ward, Early Bird).
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateDiscountOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>+ Create Discount Rule</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-3">Rule Name & Code</th>
                    <th className="py-3 px-3">Discount Type</th>
                    <th className="py-3 px-3">Discount Value</th>
                    <th className="py-3 px-3">Applicable To</th>
                    <th className="py-3 px-3">Description</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {discounts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        No discount rules configured yet. Click <strong>+ Create Discount Rule</strong> to create Sibling, Merit Scholarship, or Custom discounts.
                      </td>
                    </tr>
                  ) : (
                    discounts.map((disc) => (
                    <tr key={disc.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-900">{disc.name}</div>
                        <div className="text-[11px] font-mono text-blue-600 font-medium">
                          {disc.code}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                          disc.type === 'PERCENTAGE'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {disc.type === 'PERCENTAGE' ? (
                            <>
                              <Percent className="w-3 h-3" />
                              <span>Percentage</span>
                            </>
                          ) : (
                            <span>Fixed Amount (₹)</span>
                          )}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 font-mono font-bold text-slate-900 text-sm">
                        {disc.type === 'PERCENTAGE' ? `${disc.value}%` : `₹${disc.value.toLocaleString('en-IN')}`}
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">
                          {disc.applicableTo}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-slate-600 max-w-xs">
                        {disc.description}
                      </td>

                      <td className="py-3.5 px-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                          disc.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {disc.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <button
                          onClick={() => handleDeleteDiscount(disc.id, disc.name)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Discount Rule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Create Discount Rule */}
      {isCreateDiscountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-600 text-white rounded-lg">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">
                    Create Fee Discount / Scholarship Rule
                  </h3>
                  <p className="text-[11px] text-slate-500">Institution: {currentInstitution.name}</p>
                </div>
              </div>
              <button 
                onClick={() => setIsCreateDiscountOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDiscount} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Discount / Scholarship Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sibling / Double Student Discount"
                  value={discountName}
                  onChange={(e) => setDiscountName(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Rule Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SIBLING_20"
                    value={discountCode}
                    onChange={(e) => setDiscountCode(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Discount Type
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_AMOUNT">Fixed Amount (₹)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {discountType === 'PERCENTAGE' ? 'Discount Percentage (%) *' : 'Discount Amount (₹) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={discountType === 'PERCENTAGE' ? 100 : 1000000}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Applicable Head
                  </label>
                  <select
                    value={discountApplicableTo}
                    onChange={(e) => setDiscountApplicableTo(e.target.value as any)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="ALL">All Fee Heads</option>
                    <option value="TUITION_FEE">Tuition Fee Only</option>
                    <option value="ADMISSION_FEE">Admission Fee Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Description / Eligibility Criteria
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Applicable when 2 or more siblings enroll concurrently at KIMT"
                  value={discountDescription}
                  onChange={(e) => setDiscountDescription(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateDiscountOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-700 hover:bg-blue-600 text-white rounded-lg font-semibold shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Creating...' : 'Create Rule'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Fee Head */}
      {isCreateFeeHeadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-600 text-white rounded-lg">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm font-headline">Add Custom Fee Head</h3>
                  <p className="text-[11px] text-slate-500">{currentInstitution.name}</p>
                </div>
              </div>
              <button onClick={() => setIsCreateFeeHeadOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateFeeHead} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Fee Head Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Monthly Tuition Fee, Transport Fee, Lab Charge"
                  value={headName}
                  onChange={(e) => setHeadName(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Billing Frequency</label>
                  <select
                    value={headFrequency}
                    onChange={(e) => setHeadFrequency(e.target.value as FeeHeadConfig['frequency'])}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="One-Time">One-Time</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Half-Yearly">Half-Yearly</option>
                    <option value="Annual">Annual</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Amount (INR ₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 2500"
                    value={headAmount}
                    onChange={(e) => setHeadAmount(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Optional description of what this fee covers"
                  value={headDescription}
                  onChange={(e) => setHeadDescription(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateFeeHeadOpen(false)}
                  className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-700 hover:bg-blue-600 text-white rounded-lg font-semibold shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Adding Fee Head...' : 'Add Fee Head'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

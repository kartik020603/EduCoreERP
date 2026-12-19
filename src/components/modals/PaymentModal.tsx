'use client';

import React, { useState, useEffect } from 'react';
import { Student, PaymentMode, FeeTransaction } from '@/types/erp.types';
import { erpStore } from '@/lib/data/store';
import { formatINR, rupeesToPaise, generateIdempotencyKey } from '@/lib/finance';
import { X, Wallet, CheckCircle, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';

interface PaymentModalProps {
  institutionId: string;
  initialStudentId?: string;
  isOpen: boolean;
  onClose: () => void;
  onPaymentSuccess: (tx: FeeTransaction) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  institutionId,
  initialStudentId,
  isOpen,
  onClose,
  onPaymentSuccess
}) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [amountRupees, setAmountRupees] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [transactionRef, setTransactionRef] = useState<string>('');
  const [chequeNumber, setChequeNumber] = useState<string>('');
  const [bankName, setBankName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      setIdempotencyKey(generateIdempotencyKey());
      const studentList = erpStore.getStudents(institutionId);
      setStudents(studentList);
      if (initialStudentId) {
        setSelectedStudentId(initialStudentId);
        const s = studentList.find(st => st.id === initialStudentId);
        if (s) {
          setAmountRupees((s.balanceFeePaise / 100).toString());
        }
      } else if (studentList.length > 0) {
        setSelectedStudentId(studentList[0].id);
        setAmountRupees((studentList[0].balanceFeePaise / 100).toString());
      }
      setErrorMessage('');
    }
  }, [isOpen, institutionId, initialStudentId]);

  if (!isOpen) return null;

  const currentStudent = students.find(s => s.id === selectedStudentId);

  const handleStudentChange = (id: string) => {
    setSelectedStudentId(id);
    const s = students.find(st => st.id === id);
    if (s) {
      setAmountRupees((s.balanceFeePaise / 100).toString());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!currentStudent) {
      setErrorMessage('Please select a student.');
      return;
    }

    const paiseToCollect = rupeesToPaise(amountRupees);
    if (paiseToCollect <= 0) {
      setErrorMessage('Please enter a valid amount greater than ₹0.');
      return;
    }

    if (paiseToCollect > currentStudent.balanceFeePaise) {
      setErrorMessage(`Amount exceeds total outstanding balance (${formatINR(currentStudent.balanceFeePaise)}).`);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/fees/collect', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId,
          studentId: currentStudent.id,
          amountPaise: paiseToCollect,
          paymentMode,
          idempotencyKey: idempotencyKey || generateIdempotencyKey(),
          transactionRef: transactionRef.trim() || (paymentMode === 'UPI' ? `UPI/${Date.now()}` : undefined),
          chequeNumber: chequeNumber.trim() || undefined,
          bankName: bankName.trim() || undefined,
          headBreakdown: [
            { headName: 'Tuition Fee Installment', amountPaise: Math.round(paiseToCollect * 0.75) },
            { headName: 'Laboratory & Development', amountPaise: paiseToCollect - Math.round(paiseToCollect * 0.75) }
          ]
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Payment failed.');
      }

      setIsSubmitting(false);
      onPaymentSuccess(data.transaction);
      onClose();
    } catch (err: unknown) {
      setIsSubmitting(false);
      setErrorMessage(err instanceof Error ? err.message : 'An error occurred while processing payment.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm font-headline">Collect Fee Payment</h3>
              <p className="text-[11px] text-slate-500">Record cash, UPI or cheque collections with instant receipt</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-3 text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Student Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Student / Roll No
            </label>
            <select
              value={selectedStudentId}
              onChange={(e) => handleStudentChange(e.target.value)}
              disabled={students.length === 0}
              className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none disabled:opacity-60"
            >
              {students.length === 0 ? (
                <option value="">No students enrolled yet in this institution</option>
              ) : (
                students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} ({s.rollNumber}) — {s.className} [Due: {formatINR(s.balanceFeePaise)}]
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Financial Balance Summary Card */}
          {currentStudent && (
            <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-center text-xs">
              <div>
                <p className="text-slate-500 text-[10px]">Total Billed</p>
                <p className="font-bold text-slate-800 font-mono">{formatINR(currentStudent.totalFeePaise)}</p>
              </div>
              <div>
                <p className="text-slate-500 text-[10px]">Already Paid</p>
                <p className="font-bold text-emerald-700 font-mono">{formatINR(currentStudent.paidFeePaise)}</p>
              </div>
              <div>
                <p className="text-slate-500 text-[10px]">Balance Due</p>
                <p className="font-bold text-amber-700 font-mono">{formatINR(currentStudent.balanceFeePaise)}</p>
              </div>
            </div>
          )}

          {/* Amount to Pay */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Amount to Collect (INR ₹)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-500">₹</span>
              <input
                type="number"
                step="1"
                min="1"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                placeholder="e.g. 14500"
                className="w-full pl-8 pr-3 py-2 text-sm font-semibold font-mono bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none text-slate-900"
                required
              />
            </div>
            {currentStudent && currentStudent.balanceFeePaise > 0 && (
              <div className="flex gap-2 mt-1.5">
                <button
                  type="button"
                  onClick={() => setAmountRupees((currentStudent.balanceFeePaise / 100).toString())}
                  className="text-[10px] px-2 py-0.5 bg-blue-50 text-blue-700 rounded hover:bg-blue-100 font-medium"
                >
                  Pay Full Balance ({formatINR(currentStudent.balanceFeePaise)})
                </button>
                <button
                  type="button"
                  onClick={() => setAmountRupees((Math.round(currentStudent.balanceFeePaise / 200)).toString())}
                  className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-700 rounded hover:bg-slate-200 font-medium"
                >
                  Pay 50%
                </button>
              </div>
            )}
          </div>

          {/* Payment Mode Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Payment Mode
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['UPI', 'CASH', 'CHEQUE', 'BANK_TRANSFER'] as PaymentMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaymentMode(mode)}
                  className={`py-2 text-xs font-semibold rounded-lg border transition-all ${
                    paymentMode === mode
                      ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Conditional Fields based on Mode */}
          {paymentMode === 'UPI' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                UPI Reference / UTR Number
              </label>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="e.g. 431092849182 or GooglePay Ref"
                className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
          )}

          {paymentMode === 'CHEQUE' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cheque Number</label>
                <input
                  type="text"
                  value={chequeNumber}
                  onChange={(e) => setChequeNumber(e.target.value)}
                  placeholder="e.g. 004812"
                  className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. State Bank of India"
                  className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  required
                />
              </div>
            </div>
          )}

          {/* Modal Actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle className="w-3.5 h-3.5" />
              )}
              <span>{isSubmitting ? 'Processing Payment...' : 'Collect & Issue Receipt'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

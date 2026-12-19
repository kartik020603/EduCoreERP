'use client';

import React, { useRef } from 'react';
import { FeeTransaction, Institution } from '@/types/erp.types';
import { formatINR } from '@/lib/finance';
import { Printer, X, Download, ShieldCheck, CheckCircle2 } from 'lucide-react';

interface ReceiptModalProps {
  transaction: FeeTransaction | null;
  institution: Institution;
  isOpen: boolean;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  transaction,
  institution,
  isOpen,
  onClose
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
        {/* Header Bar */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span className="font-semibold text-slate-800 text-sm font-headline">Official Fee Payment Receipt</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-600 transition-colors shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Paper Body */}
        <div ref={printRef} className="p-8 print:p-0 text-slate-800">
          {/* Institution Header */}
          <div className="text-center pb-4 border-b-2 border-slate-800">
            <h1 className="text-xl font-bold font-headline text-slate-900 uppercase tracking-tight">
              {institution.name}
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              {institution.affiliationBoard} • Reg. No: {institution.registrationNumber || 'AICTE-UP-2018'}
            </p>
            <p className="text-xs text-slate-500">
              {institution.address.line1}, {institution.address.city}, {institution.address.state} - {institution.address.postalCode}
            </p>
            <p className="text-xs text-slate-500">
              Email: {institution.contactEmail} | Phone: {institution.contactPhone}
            </p>
          </div>

          {/* Receipt Title & Meta */}
          {transaction.status === 'REVERSED' && (
            <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-center text-xs font-bold text-rose-700 uppercase tracking-wider">
              VOIDED / REVERSED RECEIPT — NOT VALID FOR FEE CREDIT
            </div>
          )}
          <div className="flex justify-between items-center py-3 border-b border-slate-200 text-xs">
            <div>
              <p className="text-slate-500 font-medium">RECEIPT NUMBER</p>
              <p className="text-sm font-bold font-mono text-blue-900">{transaction.receiptNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-500 font-medium">DATE & TIME</p>
              <p className="font-semibold text-slate-800">{transaction.timestamp}</p>
            </div>
          </div>

          {/* Student Info Box */}
          <div className="grid grid-cols-2 gap-4 py-4 border-b border-slate-200 text-xs bg-slate-50/60 p-3 rounded-lg my-3">
            <div>
              <p className="text-slate-500">Student Name:</p>
              <p className="font-bold text-slate-900 text-sm">{transaction.studentName}</p>
            </div>
            <div>
              <p className="text-slate-500">Roll / Reg Number:</p>
              <p className="font-bold text-slate-900 text-sm font-mono">{transaction.rollNumber}</p>
            </div>
            <div>
              <p className="text-slate-500">Class / Cohort:</p>
              <p className="font-semibold text-slate-800">{transaction.className}</p>
            </div>
            <div>
              <p className="text-slate-500">Payment Mode:</p>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800">
                {transaction.paymentMode} {transaction.transactionRef ? `(${transaction.transactionRef})` : ''}
              </span>
            </div>
          </div>

          {/* Itemized Fee Breakdown Table */}
          <table className="w-full text-xs text-left my-4 border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
              <tr>
                <th className="py-2 px-3">#</th>
                <th className="py-2 px-3">Fee Particulars</th>
                <th className="py-2 px-3 text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-medium">
              {transaction.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-2 px-3 text-slate-400">{idx + 1}</td>
                  <td className="py-2 px-3 text-slate-800">{item.headName}</td>
                  <td className="py-2 px-3 text-right font-mono text-slate-900">{formatINR(item.amountPaise)}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold border-t-2 border-slate-300">
                <td colSpan={2} className="py-2.5 px-3 text-right text-slate-800 uppercase tracking-wider text-[11px]">
                  Total Amount Received:
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-sm text-blue-900">
                  {formatINR(transaction.amountPaise)}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Verification Watermark & Signature Area */}
          <div className="flex justify-between items-end pt-8 mt-6 text-xs text-slate-600">
            <div className="flex items-center gap-2 text-slate-500">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>Computer-generated official receipt • No physical signature required.</span>
            </div>
            <div className="text-center">
              <div className="w-36 border-b border-slate-400 pb-1 mb-1">
                <span className="text-[10px] text-slate-400 italic">Verified by Cashier</span>
              </div>
              <p className="font-semibold text-slate-800">{transaction.collectedBy}</p>
              <p className="text-[10px] text-slate-400">Accounts Officer</p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 print:hidden">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Close
          </button>
          <button
            onClick={handlePrint}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-600 rounded-lg transition-colors shadow-xs flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>
        </div>
      </div>
    </div>
  );
};

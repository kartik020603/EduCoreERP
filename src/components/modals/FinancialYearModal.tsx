'use client';

import React, { useState, useEffect } from 'react';
import { erpStore } from '@/lib/data/store';
import { Institution } from '@/types/erp.types';
import { Calendar, CheckCircle2, AlertTriangle, X, ArrowRight, ShieldCheck, Loader2 } from 'lucide-react';

export function getNextAcademicSession(currentSession?: string): string {
  const base = (currentSession || '2026-2027').trim();
  const match = base.match(/^(\d{4})-(\d{4})$/);
  if (match) {
    const start = parseInt(match[1], 10) + 1;
    const end = parseInt(match[2], 10) + 1;
    return `${start}-${end}`;
  }
  return '2027-2028';
}

interface FinancialYearModalProps {
  isOpen: boolean;
  onClose: () => void;
  institution: Institution;
  onSuccess: (newSession: string) => void;
}

export const FinancialYearModal: React.FC<FinancialYearModalProps> = ({
  isOpen,
  onClose,
  institution,
  onSuccess,
}) => {
  const currentSession = institution.academicSession || '2026-2027';
  const suggestedNext = getNextAcademicSession(currentSession);

  const [nextSession, setNextSession] = useState(suggestedNext);
  const [confirmed, setConfirmed] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNextSession(getNextAcademicSession(institution.academicSession || '2026-2027'));
      setConfirmed(false);
      setErrorMsg('');
    }
  }, [isOpen, institution.academicSession]);

  if (!isOpen) return null;

  const teachersCount = erpStore.getTeachers(institution.id).length;
  const classesCount = erpStore.getClasses(institution.id).length;
  const subjectsCount = erpStore.getSubjects(institution.id).length;
  const periodsCount = erpStore.getPeriods(institution.id).length;
  const timetableCount = erpStore.getTimetable(institution.id).length;
  const studentsCount = erpStore.getStudents(institution.id).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');

    if (!confirmed) {
      setErrorMsg('Please confirm that you want to archive old student records and switch to the new financial year.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/erp/sessions/rollover', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId: institution.id,
          nextSession,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not change financial year.');
        return;
      }

      onSuccess(nextSession.trim());
      onClose();
    } catch {
      setErrorMsg('Network error while transitioning financial year.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const quickPresets = [
    suggestedNext,
    getNextAcademicSession(suggestedNext),
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-600">
              <Calendar className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold font-headline">Change Financial &amp; Academic Year</h2>
              <p className="text-[11px] text-slate-300">{institution.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs">
          {/* Transition Banner */}
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-blue-50 border border-blue-200">
            <div>
              <p className="text-[11px] text-blue-700 font-semibold uppercase tracking-wide">Current Active Session</p>
              <p className="text-base font-bold text-slate-900 mt-0.5">{currentSession}</p>
            </div>
            <ArrowRight className="w-5 h-5 text-blue-600 shrink-0" />
            <div className="text-right">
              <label htmlFor="next-fy-input" className="text-[11px] text-blue-700 font-semibold uppercase tracking-wide block">
                New Financial Year
              </label>
              <input
                id="next-fy-input"
                type="text"
                value={nextSession}
                onChange={(e) => setNextSession(e.target.value)}
                placeholder="e.g. 2027-2028"
                required
                className="mt-1 w-32 px-2.5 py-1.5 text-sm font-bold text-slate-900 bg-white border border-blue-300 rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500 font-medium">Quick Select:</span>
            {quickPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setNextSession(preset)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                  nextSession === preset
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          {/* What Stays vs What Clears */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Kept As-Is (Carried Forward)</span>
              </div>
              <ul className="space-y-1 text-[11px] text-emerald-900">
                <li>• Teachers &amp; Staff ({teachersCount})</li>
                <li>• Classes &amp; Sections ({classesCount})</li>
                <li>• Subjects ({subjectsCount})</li>
                <li>• Timetable ({timetableCount} slots) &amp; Periods ({periodsCount})</li>
                <li>• Fee Heads, Structures &amp; Discounts</li>
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <div className="flex items-center gap-1.5 text-amber-900 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Reset Empty for New Year</span>
              </div>
              <ul className="space-y-1 text-[11px] text-amber-950">
                <li>• Students ({studentsCount} → <strong>0</strong> for new admissions)</li>
                <li>• Fee Collection &amp; Receipts (→ <strong>₹0</strong>)</li>
                <li>• Attendance &amp; Exam Marks (Fresh year)</li>
                <li>• Past records safely archived in History</li>
              </ul>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-[11px] text-slate-700 leading-relaxed">
              I confirm moving <strong>{institution.name}</strong> from <strong>{currentSession}</strong> to{' '}
              <strong>{nextSession || 'new session'}</strong>. Existing teachers, classes, subjects, timetable, and fee configurations remain intact, while active student enrollments start empty for new admissions.
            </span>
          </label>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-600 transition-colors shadow-xs disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              <span>{isSubmitting ? 'Switching Session...' : `Start ${nextSession || 'New'} Session`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

'use client';

import React, { useState } from 'react';
import { erpStore } from '@/lib/data/store';
import { AcademicClass, Student, DiscountRule } from '@/types/erp.types';
import { rupeesToPaise, formatINR, generateIdempotencyKey } from '@/lib/finance';
import { X, UserPlus, CheckCircle2, Tag, Percent, Sparkles, Loader2 } from 'lucide-react';

interface AdmissionModalProps {
  institutionId: string;
  isOpen: boolean;
  onClose: () => void;
  onStudentAdded: (student: Student) => void;
}

export const AdmissionModal: React.FC<AdmissionModalProps> = ({
  institutionId,
  isOpen,
  onClose,
  onStudentAdded
}) => {
  const classes = erpStore.getClasses(institutionId);
  const discounts = erpStore.getDiscountRules(institutionId);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'OTHER'>('MALE');
  const [dob, setDob] = useState('2007-06-15');
  const [bloodGroup, setBloodGroup] = useState('B+');
  const [category, setCategory] = useState('General');
  const [className, setClassName] = useState(classes[0]?.name || '');

  // Find selected class to populate its sections
  const currentClassObj = classes.find(c => c.name === className);
  const availableSections = currentClassObj?.sections?.map(s => typeof s === 'string' ? s : s.name) || ['Section A', 'Section B'];
  const [sectionName, setSectionName] = useState(availableSections[0] || 'Section A');

  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [address, setAddress] = useState('');

  // Fee & Discount calculations
  const [baseFeeRupees, setBaseFeeRupees] = useState('');
  const [selectedDiscountId, setSelectedDiscountId] = useState('');
  const [initialPaidRupees, setInitialPaidRupees] = useState('');

  // Institute-managed Student Portal Login credentials
  const [portalLoginId, setPortalLoginId] = useState('');
  const [portalPassword, setPortalPassword] = useState('Student@2026');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  // Calculate discount and net fee
  const baseFeePaise = rupeesToPaise(baseFeeRupees);
  let discountPaise = 0;
  if (selectedDiscountId) {
    discountPaise = erpStore.calculateDiscount(selectedDiscountId, baseFeePaise);
  }
  const netTotalFeePaise = Math.max(0, baseFeePaise - discountPaise);
  const initialPaidPaise = Math.min(netTotalFeePaise, rupeesToPaise(initialPaidRupees));
  const balanceFeePaise = Math.max(0, netTotalFeePaise - initialPaidPaise);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const effectiveClass = className.trim() || classes[0]?.name || '';
    if (!firstName || !lastName || !parentName || !parentPhone || !effectiveClass) {
      alert('Please fill all mandatory fields (Name, Class, Parent info).');
      return;
    }

    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const admissionNumber = `ADM-2026-${randomSuffix}`;
    const rollNumber = `${effectiveClass.slice(0, 3).toUpperCase()}-26-${randomSuffix}`;

    setIsSubmitting(true);
    try {
      // Auto-create class in PostgreSQL if tenant has none yet
      if (!classes.some(c => c.name.toLowerCase() === effectiveClass.toLowerCase())) {
        await fetch('/api/erp/academics', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            institutionId,
            action: 'CREATE_CLASS',
            name: effectiveClass,
            sectionNames: [sectionName || 'Section A'],
          }),
        });
      }

      const stuRes = await fetch('/api/erp/students', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId,
          admissionNumber,
          rollNumber,
          firstName,
          lastName,
          gender,
          dob,
          bloodGroup,
          category,
          admissionDate: new Date().toISOString().split('T')[0],
          className: effectiveClass,
          sectionName: sectionName || 'Section A',
          parentName,
          parentPhone,
          parentEmail: parentEmail || undefined,
          emergencyPhone: parentPhone,
          address: address.trim() || '-',
          totalFeePaise: baseFeePaise,
          discountRuleId: selectedDiscountId || null,
          portalLoginId: portalLoginId.trim() || admissionNumber,
        }),
      });
      const stuData = await stuRes.json();
      if (!stuRes.ok) {
        throw new Error(stuData.error || 'Failed to admit student.');
      }

      const newStudent = stuData.student as Student;

      // Provision Better Auth scrypt credentials if portal login/password provided
      if (portalPassword.trim().length >= 6) {
        await fetch(`/api/erp/students/${newStudent.id}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            institutionId,
            action: 'UPDATE_PORTAL_CREDENTIALS',
            portalLoginId: portalLoginId.trim() || admissionNumber,
            portalPassword: portalPassword.trim(),
          }),
        });
      }

      // Record initial deposit transaction cleanly via ACID ledger endpoint
      if (initialPaidPaise > 0) {
        await fetch('/api/erp/fees/collect', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            institutionId,
            studentId: newStudent.id,
            amountPaise: initialPaidPaise,
            paymentMode: 'UPI',
            idempotencyKey: generateIdempotencyKey(),
            transactionRef: `UPI/ADM/${randomSuffix}`,
            headBreakdown: [
              { headName: 'Admission & Initial Tuition Fee', amountPaise: initialPaidPaise }
            ]
          }),
        });
      }

      setFirstName('');
      setLastName('');
      setParentName('');
      setParentPhone('');
      setAddress('');
      setPortalLoginId('');
      setPortalPassword('Student@2026');
      onStudentAdded(newStudent);
      onClose();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Unable to save student admission.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50 sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-blue-100 text-blue-800">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm font-headline">New Student Admission</h3>
              <p className="text-[11px] text-slate-500">Enroll new student with academic cohort & customized discount rules</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs">
          {/* Section 1: Basic Info */}
          <div>
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] mb-2 pb-1 border-b border-slate-100">
              1. Student Personal Information
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Aman"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Verma"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Academic Cohort & Section */}
          <div>
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] mb-2 pb-1 border-b border-slate-100">
              2. Academic Class & Section Allocation
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Class / Course *</label>
                {classes.length > 0 ? (
                  <select
                    value={className}
                    onChange={(e) => {
                      setClassName(e.target.value);
                      const selCls = classes.find(c => c.name === e.target.value);
                      const secs = selCls?.sections?.map(s => typeof s === 'string' ? s : s.name) || ['Section A'];
                      setSectionName(secs[0] || 'Section A');
                    }}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-bold"
                  >
                    {classes.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="e.g. Class 10 or BCA 1st Year"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-bold"
                  />
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Section</label>
                {classes.length > 0 ? (
                  <select
                    value={sectionName}
                    onChange={(e) => setSectionName(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {availableSections.map((sec, idx) => (
                      <option key={idx} value={sec}>{sec}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={sectionName}
                    onChange={(e) => setSectionName(e.target.value)}
                    placeholder="e.g. Section A"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Parent / Guardian Info */}
          <div>
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] mb-2 pb-1 border-b border-slate-100">
              3. Parent / Guardian Contact Details
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Father / Guardian Name *</label>
                <input
                  type="text"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder="e.g. Ramesh Verma"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mobile Number (WhatsApp) *</label>
                <input
                  type="tel"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  required
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Permanent Residential Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House / Street / Sector, City, State"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Self-Service Fee & Discounts Configuration */}
          <div>
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] mb-2 pb-1 border-b border-slate-100 flex items-center justify-between">
              <span>4. Fee Structure & Discount Application</span>
              <span className="text-emerald-700 font-mono text-[10px]">Zero Floating-Point Precision</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Base Annual Fee (INR ₹)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  placeholder="e.g. 50000"
                  value={baseFeeRupees}
                  onChange={(e) => setBaseFeeRupees(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Applicable Discount / Scholarship</span>
                  <span className="text-blue-600 font-normal text-[10px]">Self-Service Rules</span>
                </label>
                <select
                  value={selectedDiscountId}
                  onChange={(e) => setSelectedDiscountId(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none text-slate-800 font-medium"
                >
                  <option value="">-- No Discount (Standard Fee) --</option>
                  {discounts.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.type === 'PERCENTAGE' ? `${d.value}% Off` : `₹${d.value.toLocaleString('en-IN')} Off`})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Discount Summary Card */}
            <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5 font-mono text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Base Annual Fee:</span>
                <span>{formatINR(baseFeePaise)}</span>
              </div>

              {discountPaise > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span className="flex items-center gap-1">
                    <Tag className="w-3 h-3" />
                    <span>Discount Applied:</span>
                  </span>
                  <span>- {formatINR(discountPaise)}</span>
                </div>
              )}

              <div className="flex justify-between text-slate-900 font-bold pt-1 border-t border-slate-200 text-sm">
                <span>Net Payable Annual Fee:</span>
                <span>{formatINR(netTotalFeePaise)}</span>
              </div>
            </div>

            {/* Initial Deposit Input */}
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Admission Deposit Collected Now (INR ₹)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 0 or 15000"
                  value={initialPaidRupees}
                  onChange={(e) => setInitialPaidRupees(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Remaining Balance Dues
                </label>
                <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg font-mono font-bold text-amber-800 text-xs">
                  {formatINR(balanceFeePaise)}
                </div>
              </div>
            </div>
          </div>

          {/* Section 5: Student / Parent Portal Credentials */}
          <div>
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] mb-2 pb-1 border-b border-slate-100">
              5. Student Portal Login Credentials (Institute Managed)
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Student User ID
                </label>
                <input
                  type="text"
                  value={portalLoginId}
                  onChange={(e) => setPortalLoginId(e.target.value)}
                  placeholder="Auto-assigned Admission # if blank"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Portal Password
                </label>
                <input
                  type="text"
                  value={portalPassword}
                  onChange={(e) => setPortalPassword(e.target.value)}
                  placeholder="e.g. Student@2026"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-700 hover:bg-blue-600 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSubmitting ? 'Enrolling Student...' : 'Confirm & Enroll Student'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

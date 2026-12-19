'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import {
  GraduationCap,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  Building2,
  Wallet,
  Phone,
  Mail,
  AlertCircle,
  LogIn,
  Loader2
} from 'lucide-react';

interface LoginPageProps {
  onBackToWebsite: () => void;
  initialMode?: 'INSTITUTE' | 'STUDENT';
  onLoginSuccess?: (role: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onBackToWebsite,
  initialMode = 'INSTITUTE',
  onLoginSuccess
}) => {
  const { login, loginStudent } = useAuth();

  const [mode, setMode] = useState<'INSTITUTE' | 'STUDENT'>(initialMode);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [publicInstitutions, setPublicInstitutions] = useState<
    { id: string; slug: string; name: string; type: string; city?: string }[]
  >([]);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg('');
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    fetch('/api/public/institutions')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.institutions)) {
          setPublicInstitutions(data.institutions);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const activeInstitutions =
    publicInstitutions.length > 0
      ? publicInstitutions
      : erpStore
          .getInstitutions()
          .filter(i => i.isActive && i.subscription.status !== 'EXPIRED')
          .map(i => ({ id: i.id, slug: i.slug, name: i.name, type: i.type, city: i.address.city }));

  const handleModeSwitch = (nextMode: 'INSTITUTE' | 'STUDENT') => {
    setMode(nextMode);
    setErrorMsg('');
    setIdentifier('');
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (mode === 'STUDENT') {
      if (!selectedInstitutionId) {
        setErrorMsg('Please select your School / College / Institute first.');
        return;
      }
      if (!identifier.trim() || !password) {
        setErrorMsg('Please enter both your Student User ID and Password.');
        return;
      }

      setIsSubmitting(true);
      try {
        const res = await loginStudent(selectedInstitutionId, identifier, password);
        if (!res.success || !res.user) {
          setErrorMsg(res.error || 'Invalid Student User ID or Password.');
          return;
        }
        if (onLoginSuccess) {
          onLoginSuccess(res.user.role);
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter both your Login ID / Email and Password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login(identifier, password);
      if (!res.success || !res.user) {
        setErrorMsg(res.error || 'Invalid credentials.');
        return;
      }

      if (onLoginSuccess) {
        onLoginSuccess(res.user.role);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isStudentMode = mode === 'STUDENT';

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30] font-sans flex flex-col justify-between">
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Panel: Editorial Security Card (Matching Stitch Screen 1d21cbea355b4452867aae06d8c3c4c9) */}
          <section
            className={`lg:col-span-6 text-white rounded-xl p-8 sm:p-10 lg:p-12 flex flex-col justify-between relative overflow-hidden shadow-md ${
              isStudentMode
                ? 'bg-gradient-to-br from-[#064e3b] to-[#047857]'
                : 'bg-gradient-to-br from-[#0f172a] to-[#1e40af]'
            }`}
          >
            <div className="relative z-10">
              {/* Branding */}
              <div className="flex items-center gap-3 mb-10">
                <div className="w-10 h-10 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5 text-white" />
                </div>
                <span className="font-headline font-extrabold text-xl tracking-tight text-white">
                  EduCore ERP
                </span>
              </div>

              <h1 className="font-headline font-bold text-3xl sm:text-4xl leading-tight tracking-tight text-white mb-8">
                {isStudentMode
                  ? 'Student & Parent Unified Campus Portal'
                  : 'Secure Single Sign-On for Every Institution'}
              </h1>

              {/* Highlights */}
              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck className="w-5 h-5 text-white/90" />
                  </div>
                  <div>
                    <p className="font-headline font-semibold text-base text-white">
                      {isStudentMode ? 'Institution-Verified Credentials' : 'Strict Multi-Tenant Data Isolation'}
                    </p>
                    <p className="text-sm text-white/80 mt-0.5 leading-relaxed">
                      {isStudentMode
                        ? 'Select your institution and sign in with the User ID and password issued by your school or college.'
                        : 'Each college or school only sees its own encrypted campus data upon sign-in.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Building2 className="w-5 h-5 text-white/90" />
                  </div>
                  <div>
                    <p className="font-headline font-semibold text-base text-white">
                      {isStudentMode ? 'One Portal for Student & Parent' : 'Role-Scoped Institutional Access'}
                    </p>
                    <p className="text-sm text-white/80 mt-0.5 leading-relaxed">
                      {isStudentMode
                        ? 'View attendance, timetable, exam results, circulars, and notices together in one place.'
                        : 'Dedicated portals for Institution Admins, Principals, Accountants, Teachers, and Platform Owners.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Wallet className="w-5 h-5 text-white/90" />
                  </div>
                  <div>
                    <p className="font-headline font-semibold text-base text-white">
                      {isStudentMode ? 'Fee Balances & Instant Receipts' : 'Zero-Drift Financial Ledgers'}
                    </p>
                    <p className="text-sm text-white/80 mt-0.5 leading-relaxed">
                      {isStudentMode
                        ? 'Check pending dues and print official fee payment receipts anytime.'
                        : 'Immutable receipt history and real-time fee reconciliation across all campus accounts.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Support Helpline Footer inside Left Card */}
            <div className="relative z-10 mt-10 pt-6 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-white/80">
              <a href="tel:+918410617268" className="flex items-center gap-2 font-medium text-white hover:underline">
                <Phone className="w-4 h-4" />
                <span>+91 8410617268</span>
              </a>
              <a
                href="mailto:ravikartikcomputers@gmail.com"
                className="flex items-center gap-2 font-medium text-white hover:underline"
              >
                <Mail className="w-4 h-4" />
                <span>ravikartikcomputers@gmail.com</span>
              </a>
            </div>
          </section>

          {/* Right Panel: Crisp White Login Card */}
          <section className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-8 sm:p-10 lg:p-12 flex flex-col justify-center shadow-sm">
            <div className="w-full max-w-md mx-auto">
              {/* Portal Type Toggle: Institute vs Student */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 mb-6">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('INSTITUTE')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    !isStudentMode
                      ? 'bg-white text-[#1e40af] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Institute Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('STUDENT')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isStudentMode
                      ? 'bg-white text-[#00563a] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Student Login</span>
                </button>
              </div>

              <div className="mb-6">
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold mb-3 ${
                    isStudentMode
                      ? 'bg-emerald-50 text-[#00563a]'
                      : 'bg-blue-50 text-[#1e40af]'
                  }`}
                >
                  {isStudentMode ? <GraduationCap className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  <span>{isStudentMode ? 'Student & Parent Sign-In' : 'Verified Workspace Sign-In'}</span>
                </div>
                <h2 className="font-headline font-bold text-2xl sm:text-3xl text-[#0b1c30] tracking-tight">
                  {isStudentMode ? 'Student Portal Login' : 'Sign in to EduCore ERP'}
                </h2>
                <p className="text-sm text-[#444653] mt-2 leading-relaxed">
                  {isStudentMode
                    ? 'Select your institution, then enter the Student User ID and Password provided by your institute.'
                    : 'Enter your Institution Login ID / Email and Password to access your campus workspace.'}
                </p>
              </div>

              {errorMsg && (
                <div className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {isStudentMode && (
                  <div>
                    <label
                      htmlFor="student-institution"
                      className="block text-xs font-semibold text-[#0b1c30] mb-1.5"
                    >
                      Select Your School / College / Institute *
                    </label>
                    <select
                      id="student-institution"
                      required
                      value={selectedInstitutionId}
                      onChange={(e) => setSelectedInstitutionId(e.target.value)}
                      className="w-full px-4 py-3 rounded-lg bg-[#f8f9ff] border border-slate-300 text-[#0b1c30] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00563a]/20 focus:border-[#00563a]"
                    >
                      <option value="">-- Select Your Institution --</option>
                      {activeInstitutions.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.name}{inst.city ? ` (${inst.city})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-semibold text-[#0b1c30] mb-1.5"
                  >
                    {isStudentMode ? 'Student User ID *' : 'Institution Login ID or Email *'}
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      isStudentMode
                        ? 'e.g. ADM-2024-0042 or Institute Student ID'
                        : 'e.g. KIMT-ADMIN or admin@kimt.edu.in'
                    }
                    className="w-full px-4 py-3 rounded-lg bg-[#f8f9ff] border border-slate-300 text-[#0b1c30] placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e40af]/20 focus:border-[#1e40af]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[#0b1c30] mb-1.5"
                  >
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-4 pr-11 py-3 rounded-lg bg-[#f8f9ff] border border-slate-300 text-[#0b1c30] placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e40af]/20 focus:border-[#1e40af]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 px-3.5 flex items-center text-slate-500 hover:text-[#1e40af] transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`w-full py-3.5 px-6 rounded-lg text-white font-headline font-semibold text-sm tracking-wide shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                      isStudentMode
                        ? 'bg-[#00563a] hover:bg-[#00442d]'
                        : 'bg-[#1e40af] hover:bg-[#00288e]'
                    }`}
                  >
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                    <span>
                      {isSubmitting
                        ? 'Verifying...'
                        : isStudentMode
                        ? 'Sign In to Student Portal'
                        : 'Sign In to Workspace'}
                    </span>
                  </button>
                </div>
              </form>

              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={onBackToWebsite}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#444653] hover:text-[#1e40af] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Main Website</span>
                </button>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200 text-center">
                <p className="text-xs text-[#444653]">
                  {isStudentMode ? (
                    <>User ID &amp; password are issued by your institute office. Helpline:{' '}</>
                  ) : (
                    <>Need institution credentials or subscription renewal? Call{' '}</>
                  )}
                  <a href="tel:8410617268" className="font-semibold text-[#1e40af] hover:underline">
                    8410617268
                  </a>
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="bg-[#eff4ff] border-t border-slate-200/70 w-full">
        <div className="w-full max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row justify-between items-center text-xs gap-3 text-[#444653]">
          <p>© {new Date().getFullYear()} EduCore ERP. Multi-Tenant Education SaaS Platform.</p>
          <div className="flex items-center gap-6">
            <a href="tel:8410617268" className="hover:text-[#1e40af]">Support: +91 8410617268</a>
            <a href="mailto:ravikartikcomputers@gmail.com" className="hover:text-[#1e40af]">ravikartikcomputers@gmail.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
};

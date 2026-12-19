'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import {
  Institution,
  SaasSubscriptionPayment,
  BillingCycle,
  PaymentMode,
  User,
  DemoRequest
} from '@/types/erp.types';
import { formatINR, rupeesToPaise, generateIdempotencyKey } from '@/lib/finance';
import {
  Building2,
  TrendingUp,
  Plus,
  Search,
  CheckCircle2,
  X,
  CreditCard,
  RefreshCw,
  KeyRound,
  Calendar,
  PhoneCall,
  AlertTriangle,
  Printer,
  ShieldCheck,
  UserPlus,
  Loader2
} from 'lucide-react';

interface PlatformAuditLog {
  id: string;
  institutionId: string | null;
  institutionName: string;
  action: string;
  entityName: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export const SuperAdminDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'COLLEGES' | 'PAYMENTS' | 'LEADS' | 'AUDIT'>('COLLEGES');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [institutions, setInstitutions] = useState<Institution[]>(() => erpStore.getInstitutions());
  const [payments, setPayments] = useState<SaasSubscriptionPayment[]>(() => erpStore.getSaasPayments());
  const [leads, setLeads] = useState<DemoRequest[]>(() => erpStore.getDemoRequests());
  const [auditLogs, setAuditLogs] = useState<PlatformAuditLog[]>([]);

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Modal 1: Provision New College + Admin Credentials
  const [showProvisionModal, setShowProvisionModal] = useState<boolean>(false);
  const [newInstName, setNewInstName] = useState('');
  const [newInstSlug, setNewInstSlug] = useState('');
  const [newInstType, setNewInstType] = useState<Institution['type']>('COLLEGE');
  const [newInstCity, setNewInstCity] = useState('');
  const [newInstEmail, setNewInstEmail] = useState('');
  const [newInstPhone, setNewInstPhone] = useState('');
  const [newPlanName, setNewPlanName] = useState<Institution['subscription']['planName']>('Professional');
  const [newStudentLimit, setNewStudentLimit] = useState<number>(2000);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminLoginId, setNewAdminLoginId] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [initialPaymentRupees, setInitialPaymentRupees] = useState('');

  // Modal 2: Renew Subscription & Collect SaaS Payment
  const [renewTargetInst, setRenewTargetInst] = useState<Institution | null>(null);
  const [renewPlan, setRenewPlan] = useState<Institution['subscription']['planName']>('Professional');
  const [renewCycle, setRenewCycle] = useState<BillingCycle>('ANNUAL');
  const [renewAmountRupees, setRenewAmountRupees] = useState('23988');
  const [renewMode, setRenewMode] = useState<PaymentMode>('UPI');
  const [renewRef, setRenewRef] = useState('');
  const [renewNotes, setRenewNotes] = useState('');

  // Modal 3: Manage Subscription Status / Expiry / Limits
  const [editSubInst, setEditSubInst] = useState<Institution | null>(null);
  const [editPlan, setEditPlan] = useState<Institution['subscription']['planName']>('Professional');
  const [editStatus, setEditStatus] = useState<Institution['subscription']['status']>('ACTIVE');
  const [editLimit, setEditLimit] = useState<number>(2000);
  const [editExpiresAt, setEditExpiresAt] = useState<string>('');

  // Modal 4: Manage College Login Credentials
  const [credsTargetInst, setCredsTargetInst] = useState<Institution | null>(null);
  const [instUsers, setInstUsers] = useState<User[]>([]);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserLoginId, setEditUserLoginId] = useState('');
  const [editUserPassword, setEditUserPassword] = useState('');
  const [addCredName, setAddCredName] = useState('');
  const [addCredLoginId, setAddCredLoginId] = useState('');
  const [addCredEmail, setAddCredEmail] = useState('');
  const [addCredPassword, setAddCredPassword] = useState('');
  const [addCredRole, setAddCredRole] = useState<User['role']>('INSTITUTION_ADMIN');

  // Receipt print preview
  const [printPayment, setPrintPayment] = useState<SaasSubscriptionPayment | null>(null);

  const refreshAll = useCallback(async (targetUsersInstId?: string) => {
    try {
      const qs = targetUsersInstId ? `?usersForInstitutionId=${encodeURIComponent(targetUsersInstId)}` : '';
      const res = await fetch(`/api/super-admin/overview${qs}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.institutions)) setInstitutions(data.institutions);
      if (Array.isArray(data.payments)) setPayments(data.payments);
      if (Array.isArray(data.leads)) setLeads(data.leads);
      if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
      if (Array.isArray(data.users)) setInstUsers(data.users);
    } catch {
      // Keep current state on network hiccup
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Live KPI metrics
  const totalInstCount = institutions.length;
  const activeInstCount = institutions.filter(i => i.isActive && i.subscription.status === 'ACTIVE').length;
  const totalRevenuePaise = payments.reduce((sum, p) => sum + p.amountPaise, 0);
  const estimatedMrrPaise = institutions
    .filter(i => i.isActive && i.subscription.status === 'ACTIVE')
    .reduce((sum, i) => sum + i.subscription.priceMonthlyPaise, 0);
  const newLeadsCount = leads.filter(l => l.status === 'NEW').length;

  const filteredInstitutions = institutions.filter(inst => {
    if (statusFilter !== 'ALL' && inst.subscription.status !== statusFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      return (
        inst.name.toLowerCase().includes(q) ||
        inst.slug.toLowerCase().includes(q) ||
        inst.address.city.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const planDefaults: Record<Institution['subscription']['planName'], { priceMonthlyPaise: number; limit: number }> = {
    Starter: { priceMonthlyPaise: 49900, limit: 250 },
    Standard: { priceMonthlyPaise: 99900, limit: 750 },
    Professional: { priceMonthlyPaise: 199900, limit: 2500 },
    Enterprise: { priceMonthlyPaise: 499900, limit: 10000 }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!newInstName.trim() || !newInstSlug.trim() || !newInstEmail.trim() || !newAdminLoginId.trim() || !newAdminPassword.trim()) {
      alert('Please fill institution details, login ID, and password.');
      return;
    }

    const cleanSlug = newInstSlug.toLowerCase().replace(/[^a-z0-9-]/g, '');
    const initAmtPaise = rupeesToPaise(initialPaymentRupees);

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/super-admin/institutions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: newInstName.trim(),
          slug: cleanSlug,
          type: newInstType,
          contactEmail: newInstEmail.trim(),
          contactPhone: newInstPhone.trim() || '+91 98000 00000',
          city: newInstCity.trim() || 'India',
          planName: newPlanName,
          studentLimit: Number(newStudentLimit) || planDefaults[newPlanName].limit,
          adminName: newAdminName.trim() || `${newInstName.trim()} Admin`,
          adminLoginId: newAdminLoginId.trim().toUpperCase(),
          adminPassword: newAdminPassword,
          initialPaymentPaise: initAmtPaise,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Could not onboard college.');
        return;
      }

      await refreshAll();
      setShowProvisionModal(false);
      setNewInstName('');
      setNewInstSlug('');
      setNewInstCity('');
      setNewInstEmail('');
      setNewInstPhone('');
      setNewAdminName('');
      setNewAdminLoginId('');
      setNewAdminPassword('');
      setInitialPaymentRupees('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openRenewModal = (inst: Institution) => {
    setRenewTargetInst(inst);
    setRenewPlan(inst.subscription.planName);
    setRenewCycle('ANNUAL');
    const monthlyRupees = Math.round((inst.subscription.priceMonthlyPaise || 99900) / 100);
    setRenewAmountRupees(String(monthlyRupees * 12));
    setRenewMode('UPI');
    setRenewRef('');
    setRenewNotes('');
  };

  const handleCycleChange = (cycle: BillingCycle, plan: Institution['subscription']['planName']) => {
    setRenewCycle(cycle);
    const baseMonthlyRupees = Math.round(planDefaults[plan].priceMonthlyPaise / 100);
    const months = cycle === 'ANNUAL' ? 12 : cycle === 'HALF_YEARLY' ? 6 : cycle === 'QUARTERLY' ? 3 : 1;
    setRenewAmountRupees(String(baseMonthlyRupees * months));
  };

  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewTargetInst || isSubmitting) return;

    const amtPaise = rupeesToPaise(renewAmountRupees);
    if (amtPaise <= 0) {
      alert('Please enter a valid payment amount.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/super-admin/institutions', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'RENEW_SUBSCRIPTION',
          institutionId: renewTargetInst.id,
          planName: renewPlan,
          billingCycle: renewCycle,
          amountPaise: amtPaise,
          paymentMode: renewMode,
          transactionRef: renewRef.trim() || undefined,
          notes: renewNotes.trim() || undefined,
          idempotencyKey: generateIdempotencyKey(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Renewal failed.');
        return;
      }

      await refreshAll();
      setRenewTargetInst(null);
      if (data.payment) {
        setPrintPayment({
          id: data.payment.id,
          invoiceNumber: data.payment.invoice_number,
          institutionId: renewTargetInst.id,
          institutionName: renewTargetInst.name,
          planName: data.payment.plan_name,
          billingCycle: data.payment.billing_cycle,
          amountPaise: Number(data.payment.amount_paise),
          paymentMode: data.payment.payment_mode,
          transactionRef: data.payment.transaction_ref || undefined,
          paidOn: new Date(data.payment.paid_on).toISOString().split('T')[0],
          extendedUntil: new Date(data.payment.extended_until).toISOString().split('T')[0],
          recordedBy: currentUser?.fullName || 'Platform Owner',
          notes: data.payment.notes || undefined,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditSubModal = (inst: Institution) => {
    setEditSubInst(inst);
    setEditPlan(inst.subscription.planName);
    setEditStatus(inst.subscription.status);
    setEditLimit(inst.subscription.studentLimit);
    setEditExpiresAt(inst.subscription.expiresAt);
  };

  const handleEditSubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSubInst || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await fetch('/api/super-admin/institutions', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'UPDATE_SUBSCRIPTION',
          institutionId: editSubInst.id,
          planName: editPlan,
          status: editStatus,
          studentLimit: Number(editLimit),
          expiresAt: editExpiresAt,
        }),
      });

      await refreshAll();
      setEditSubInst(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openCredsModal = async (inst: Institution) => {
    setCredsTargetInst(inst);
    setInstUsers([]);
    setEditingUserId(null);
    setAddCredName('');
    setAddCredLoginId('');
    setAddCredEmail('');
    setAddCredPassword('');
    await refreshAll(inst.id);
  };

  const handleSaveUserEdit = async (userId: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/super-admin/institutions', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'RESET_CREDENTIAL',
          userId,
          loginId: editUserLoginId.trim().toUpperCase(),
          password: editUserPassword,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not reset credentials.');
        return;
      }
      setEditingUserId(null);
      await refreshAll(credsTargetInst?.id);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !credsTargetInst || !addCredName.trim() || !addCredLoginId.trim() || !addCredEmail.trim() || !addCredPassword.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/super-admin/institutions', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'CREATE_CREDENTIAL',
          institutionId: credsTargetInst.id,
          fullName: addCredName.trim(),
          loginId: addCredLoginId.trim().toUpperCase(),
          email: addCredEmail.trim(),
          password: addCredPassword,
          role: addCredRole,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Could not add login.');
        return;
      }

      setAddCredName('');
      setAddCredLoginId('');
      setAddCredEmail('');
      setAddCredPassword('');
      await refreshAll(credsTargetInst.id);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (id: string) => {
    await fetch('/api/super-admin/institutions', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ action: 'TOGGLE_STATUS', institutionId: id }),
    });
    await refreshAll();
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 text-white p-6 rounded-xl border border-slate-800 shadow-md">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-bold font-headline text-white">
              Platform Owner Admin Panel
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SaaS Control Plane Live
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Manage onboarded colleges &amp; schools, assign login IDs/passwords, process subscription renewals, and track SaaS payments.
          </p>
        </div>

        <button
          onClick={() => setShowProvisionModal(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors shadow-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>+ Onboard New College &amp; Login</span>
        </button>
      </div>

      {/* 2. Real Live Platform KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Onboarded Colleges / Schools</span>
            <div className="p-2 bg-blue-50 text-blue-700 rounded-lg">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-headline text-slate-900">{totalInstCount}</span>
            <span className="text-xs font-semibold text-emerald-600">{activeInstCount} Active</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Strict tenant isolation active</p>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Subscription Revenue</span>
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-headline font-mono text-slate-900">
              {formatINR(totalRevenuePaise)}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">{payments.length} recorded SaaS invoices</p>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Monthly Run Rate (MRR)</span>
            <div className="p-2 bg-purple-50 text-purple-700 rounded-lg">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-headline font-mono text-purple-700">
              {formatINR(estimatedMrrPaise)}
            </span>
            <span className="text-xs text-slate-500">/mo</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Across active paid plans</p>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Website Demo Inquiries</span>
            <div className="p-2 bg-amber-50 text-amber-700 rounded-lg">
              <PhoneCall className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-headline text-slate-900">{leads.length}</span>
            {newLeadsCount > 0 && (
              <span className="text-xs font-semibold text-amber-700">{newLeadsCount} New</span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Helpline: +91 8410617268</p>
        </div>
      </div>

      {/* 3. Navigation Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveSubTab('COLLEGES')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'COLLEGES' ? 'bg-blue-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Colleges, Subscriptions &amp; Logins ({institutions.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('PAYMENTS')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'PAYMENTS' ? 'bg-blue-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Renewals &amp; SaaS Payments ({payments.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('LEADS')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'LEADS' ? 'bg-blue-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <PhoneCall className="w-4 h-4" />
          <span>Demo Leads ({leads.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('AUDIT')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'AUDIT' ? 'bg-blue-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Audit Explorer ({auditLogs.length})</span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: COLLEGES & SUBSCRIPTIONS DIRECTORY
          ========================================================================= */}
      {activeSubTab === 'COLLEGES' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search college name, slug, or city..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
              {(['ALL', 'ACTIVE', 'TRIAL', 'PAST_DUE', 'EXPIRED'] as string[]).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-md transition-all ${
                    statusFilter === st ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-3 px-3">College / Institution</th>
                  <th className="py-3 px-3">Subscription Plan</th>
                  <th className="py-3 px-3">Expires On</th>
                  <th className="py-3 px-3">Student Quota</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Management Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInstitutions.map((inst) => {
                  const liveStudents = erpStore.getStudents(inst.id).length || inst.stats.totalStudents;
                  const pct = Math.round((liveStudents / inst.subscription.studentLimit) * 100);
                  const adminUser = erpStore.getUsersByInstitution(inst.id).find(u => u.role === 'INSTITUTION_ADMIN');

                  return (
                    <tr key={inst.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-900">{inst.name}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <span className="font-mono text-blue-700">{inst.slug}.educore.in</span>
                          <span>•</span>
                          <span>{inst.type}</span>
                          {adminUser && (
                            <>
                              <span>•</span>
                              <span className="font-mono text-slate-600">ID: {adminUser.loginId || adminUser.email}</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-900">{inst.subscription.planName}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {formatINR(inst.subscription.priceMonthlyPaise)}/mo
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-mono font-semibold text-slate-700">
                        {inst.subscription.expiresAt}
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="w-28">
                          <div className="flex justify-between text-[10px] font-mono text-slate-600 mb-1">
                            <span>{liveStudents}</span>
                            <span>{inst.subscription.studentLimit}</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${pct > 85 ? 'bg-amber-600' : 'bg-blue-600'}`}
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            inst.isActive && inst.subscription.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : inst.subscription.status === 'TRIAL'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}>
                            {inst.isActive ? inst.subscription.status : 'SUSPENDED'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            onClick={() => openRenewModal(inst)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Renew / Pay</span>
                          </button>

                          <button
                            onClick={() => openCredsModal(inst)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Logins</span>
                          </button>

                          <button
                            onClick={() => openEditSubModal(inst)}
                            className="px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                          >
                            Edit Plan
                          </button>

                          <button
                            onClick={() => handleToggleStatus(inst.id)}
                            className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md ${
                              inst.isActive
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {inst.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: RENEWALS & SAAS PAYMENTS LEDGER
          ========================================================================= */}
      {activeSubTab === 'PAYMENTS' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold font-headline text-slate-900">
                SaaS Subscription Renewals &amp; Payment History
              </h2>
              <p className="text-xs text-slate-500">
                Immutable ledger of college plan activations, renewals, and invoices
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">College / Institution</th>
                  <th className="py-3 px-4">Plan &amp; Cycle</th>
                  <th className="py-3 px-4 text-right">Amount Paid</th>
                  <th className="py-3 px-4">Mode &amp; Ref</th>
                  <th className="py-3 px-4">Paid On</th>
                  <th className="py-3 px-4">Extended Until</th>
                  <th className="py-3 px-4 text-center">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No SaaS subscription payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-700">{p.invoiceNumber}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{p.institutionName}</td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-800">{p.planName}</span>{' '}
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {p.billingCycle}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700">
                        {formatINR(p.amountPaise)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800">
                          {p.paymentMode}
                        </span>
                        {p.transactionRef && (
                          <span className="ml-1.5 font-mono text-[10px] text-slate-500">{p.transactionRef}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600">{p.paidOn}</td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-blue-800">{p.extendedUntil}</td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => setPrintPayment(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-md"
                        >
                          <Printer className="w-3 h-3" />
                          <span>Invoice</span>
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

      {/* =========================================================================
          TAB 3: DEMO LEADS FROM MAIN WEBSITE
          ========================================================================= */}
      {activeSubTab === 'LEADS' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-base font-bold font-headline text-slate-900">
              Website Demo &amp; Onboarding Inquiries
            </h2>
            <p className="text-xs text-slate-500">
              Leads submitted from the public EduCore ERP landing page Contact form
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-3 px-4">Institution Name</th>
                  <th className="py-3 px-4">Phone / WhatsApp</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Submitted Date</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No website demo inquiries received yet.
                    </td>
                  </tr>
                ) : (
                  leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4 font-bold text-slate-900">{lead.institutionName}</td>
                      <td className="py-3.5 px-4 font-mono text-blue-700 font-semibold">{lead.phone}</td>
                      <td className="py-3.5 px-4 text-slate-600">{lead.institutionType}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{lead.submittedAt}</td>
                      <td className="py-3.5 px-4">
                        <select
                          value={lead.status}
                          onChange={async (e) => {
                            await fetch('/api/super-admin/institutions', {
                              method: 'PATCH',
                              headers: { 'content-type': 'application/json' },
                              credentials: 'include',
                              body: JSON.stringify({
                                action: 'UPDATE_DEMO_STATUS',
                                leadId: lead.id,
                                status: e.target.value,
                              }),
                            });
                            await refreshAll();
                          }}
                          className="px-2 py-1 text-[11px] font-bold rounded border border-slate-200 bg-slate-50"
                        >
                          <option value="NEW">NEW</option>
                          <option value="CONTACTED">CONTACTED</option>
                          <option value="ONBOARDED">ONBOARDED</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: PLATFORM SECURITY & FINANCIAL AUDIT EXPLORER
          ========================================================================= */}
      {activeSubTab === 'AUDIT' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-base font-bold font-headline text-slate-900">
              Security &amp; Financial Audit Trail
            </h2>
            <p className="text-xs text-slate-500">
              Immutable append-only Neon PostgreSQL audit records across all tenant operations and blocked tampering attempts
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Institution</th>
                  <th className="py-3 px-4">Target Entity</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            log.action.includes('BLOCKED')
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{log.institutionName}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {log.entityName} ({log.entityId.slice(0, 8)}...)
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                        {JSON.stringify(log.details)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: ONBOARD NEW COLLEGE + LOGIN CREDENTIALS
          ========================================================================= */}
      {showProvisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden my-8">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm font-headline">
                Onboard New College / Institution &amp; Create Login
              </h3>
              <button onClick={() => setShowProvisionModal(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTenant} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Institution Full Name *</label>
                <input
                  type="text"
                  required
                  value={newInstName}
                  onChange={(e) => setNewInstName(e.target.value)}
                  placeholder="e.g. St. Xavier Degree College"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subdomain Slug *</label>
                  <input
                    type="text"
                    required
                    value={newInstSlug}
                    onChange={(e) => setNewInstSlug(e.target.value)}
                    placeholder="e.g. stxavier"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Type</label>
                  <select
                    value={newInstType}
                    onChange={(e) => setNewInstType(e.target.value as Institution['type'])}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="SCHOOL">School</option>
                    <option value="COLLEGE">College</option>
                    <option value="COACHING">Coaching Institute</option>
                    <option value="COMPUTER_INSTITUTE">Computer Training Center</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={newInstCity}
                    onChange={(e) => setNewInstCity(e.target.value)}
                    placeholder="e.g. Agra"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={newInstPhone}
                    onChange={(e) => setNewInstPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <p className="font-bold text-slate-800 mb-2">College Login Credentials *</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Admin Name</label>
                    <input
                      type="text"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="e.g. Dr. R. Gupta"
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Official Email *</label>
                    <input
                      type="email"
                      required
                      value={newInstEmail}
                      onChange={(e) => setNewInstEmail(e.target.value)}
                      placeholder="admin@college.edu.in"
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Login ID *</label>
                    <input
                      type="text"
                      required
                      value={newAdminLoginId}
                      onChange={(e) => setNewAdminLoginId(e.target.value)}
                      placeholder="e.g. XAVIER-ADMIN"
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Password *</label>
                    <input
                      type="text"
                      required
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="Assign password"
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <p className="font-bold text-slate-800 mb-2">Subscription Plan &amp; Initial Payment</p>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Plan</label>
                    <select
                      value={newPlanName}
                      onChange={(e) => {
                        const p = e.target.value as Institution['subscription']['planName'];
                        setNewPlanName(p);
                        setNewStudentLimit(planDefaults[p].limit);
                      }}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                    >
                      <option value="Starter">Starter (₹499/mo)</option>
                      <option value="Standard">Standard (₹999/mo)</option>
                      <option value="Professional">Professional (₹1,999/mo)</option>
                      <option value="Enterprise">Enterprise</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Student Limit</label>
                    <input
                      type="number"
                      value={newStudentLimit}
                      onChange={(e) => setNewStudentLimit(Number(e.target.value))}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Initial Paid (₹)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0 or 23988"
                      value={initialPaymentRupees}
                      onChange={(e) => setInitialPaymentRupees(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProvisionModal(false)}
                  className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-blue-700 hover:bg-blue-600 rounded-lg shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Provisioning College...' : 'Create College Workspace'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: RENEW SUBSCRIPTION & COLLECT SAAS PAYMENT
          ========================================================================= */}
      {renewTargetInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-sm font-headline">
                  Renew Subscription &amp; Record Payment
                </h3>
                <p className="text-[11px] text-slate-500">{renewTargetInst.name}</p>
              </div>
              <button onClick={() => setRenewTargetInst(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRenewSubmit} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-100 flex justify-between">
                <span className="text-slate-600">Current Expiry:</span>
                <strong className="font-mono text-blue-900">{renewTargetInst.subscription.expiresAt}</strong>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plan</label>
                  <select
                    value={renewPlan}
                    onChange={(e) => {
                      const p = e.target.value as Institution['subscription']['planName'];
                      setRenewPlan(p);
                      handleCycleChange(renewCycle, p);
                    }}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Starter">Starter (₹499/mo)</option>
                    <option value="Standard">Standard (₹999/mo)</option>
                    <option value="Professional">Professional (₹1,999/mo)</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Renewal Period</label>
                  <select
                    value={renewCycle}
                    onChange={(e) => handleCycleChange(e.target.value as BillingCycle, renewPlan)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="MONTHLY">1 Month</option>
                    <option value="QUARTERLY">3 Months (Quarterly)</option>
                    <option value="HALF_YEARLY">6 Months</option>
                    <option value="ANNUAL">12 Months (Annual)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Amount Received (INR ₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={renewAmountRupees}
                    onChange={(e) => setRenewAmountRupees(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={renewMode}
                    onChange={(e) => setRenewMode(e.target.value as PaymentMode)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="CARD">Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Transaction Ref / UTR (Optional)</label>
                <input
                  type="text"
                  value={renewRef}
                  onChange={(e) => setRenewRef(e.target.value)}
                  placeholder="e.g. UPI/432198765"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={renewNotes}
                  onChange={(e) => setRenewNotes(e.target.value)}
                  placeholder="e.g. Renewed for 2026-27 session"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenewTargetInst(null)}
                  className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Processing Renewal...' : 'Confirm Payment & Renew'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: EDIT SUBSCRIPTION PLAN / STATUS / EXPIRY
          ========================================================================= */}
      {editSubInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-sm font-headline">Edit Subscription &amp; Limits</h3>
                <p className="text-[11px] text-slate-500">{editSubInst.name}</p>
              </div>
              <button onClick={() => setEditSubInst(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditSubSubmit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subscription Plan</label>
                  <select
                    value={editPlan}
                    onChange={(e) => {
                      const p = e.target.value as Institution['subscription']['planName'];
                      setEditPlan(p);
                      setEditLimit(planDefaults[p].limit);
                    }}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Starter">Starter</option>
                    <option value="Standard">Standard</option>
                    <option value="Professional">Professional</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subscription Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as Institution['subscription']['status'])}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="TRIAL">TRIAL</option>
                    <option value="PAST_DUE">PAST_DUE</option>
                    <option value="EXPIRED">EXPIRED (Blocks Login)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Student Seat Limit</label>
                  <input
                    type="number"
                    value={editLimit}
                    onChange={(e) => setEditLimit(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={editExpiresAt}
                    onChange={(e) => setEditExpiresAt(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditSubInst(null)}
                  className="px-4 py-2 font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-blue-700 hover:bg-blue-600 rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Saving...' : 'Save Subscription'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: MANAGE COLLEGE LOGIN CREDENTIALS (ID & PASSWORD)
          ========================================================================= */}
      {credsTargetInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden my-8">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-sm font-headline">
                  Login Credentials — {credsTargetInst.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Manage IDs &amp; passwords used on the website Login portal
                </p>
              </div>
              <button onClick={() => setCredsTargetInst(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              {/* Existing Credentials */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                  Active Accounts ({instUsers.length})
                </h4>
                {instUsers.length === 0 ? (
                  <p className="text-slate-400 py-3">No logins created yet for this college.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {instUsers.map((u) => {
                      const isEditing = editingUserId === u.id;

                      return (
                        <div key={u.id} className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900">
                              {u.fullName}{' '}
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 text-[10px]">
                                {u.role.replace('_', ' ')}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              Email: {u.email}
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editUserLoginId}
                                onChange={(e) => setEditUserLoginId(e.target.value)}
                                placeholder="Login ID"
                                className="w-28 p-1.5 border border-slate-300 rounded font-mono text-[11px]"
                              />
                              <input
                                type="password"
                                value={editUserPassword}
                                onChange={(e) => setEditUserPassword(e.target.value)}
                                placeholder="New Password"
                                className="w-28 p-1.5 border border-slate-300 rounded font-mono text-[11px]"
                              />
                              <button
                                onClick={() => handleSaveUserEdit(u.id)}
                                className="px-2.5 py-1.5 bg-emerald-600 text-white rounded font-semibold text-[11px]"
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 font-mono text-[11px]">
                              <span className="px-2 py-1 bg-slate-100 rounded text-slate-800">
                                ID: {u.loginId || '-'}
                              </span>
                              <span className="px-2 py-1 bg-emerald-50 border border-emerald-200 rounded text-emerald-800">
                                scrypt (Hashed)
                              </span>
                              <button
                                onClick={() => {
                                  setEditingUserId(u.id);
                                  setEditUserLoginId(u.loginId || '');
                                  setEditUserPassword('');
                                }}
                                className="px-2 py-1 text-blue-700 hover:bg-blue-50 rounded font-sans font-semibold"
                              >
                                Reset
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add Additional Login */}
              <form onSubmit={handleAddCredential} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                  <span>Add Login Account for This College</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={addCredName}
                    onChange={(e) => setAddCredName(e.target.value)}
                    placeholder="Staff / User Full Name *"
                    className="p-2 bg-white border border-slate-200 rounded-lg"
                  />
                  <select
                    value={addCredRole}
                    onChange={(e) => setAddCredRole(e.target.value as User['role'])}
                    className="p-2 bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="INSTITUTION_ADMIN">Institution Admin</option>
                    <option value="PRINCIPAL">Principal</option>
                    <option value="ACCOUNTANT">Accountant</option>
                    <option value="TEACHER">Teacher</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={addCredLoginId}
                    onChange={(e) => setAddCredLoginId(e.target.value)}
                    placeholder="Login ID (e.g. ABC-ADMIN) *"
                    className="p-2 bg-white border border-slate-200 rounded-lg font-mono uppercase"
                  />
                  <input
                    type="email"
                    required
                    value={addCredEmail}
                    onChange={(e) => setAddCredEmail(e.target.value)}
                    placeholder="Email Address *"
                    className="p-2 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    value={addCredPassword}
                    onChange={(e) => setAddCredPassword(e.target.value)}
                    placeholder="Password *"
                    className="p-2 bg-white border border-slate-200 rounded-lg font-mono sm:col-span-2"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white rounded-lg font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isSubmitting ? 'Creating Login...' : 'Create Login Account'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 5: SAAS SUBSCRIPTION INVOICE PREVIEW
          ========================================================================= */}
      {printPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base font-headline">EduCore ERP SaaS Invoice</h3>
                <p className="font-mono text-blue-700 font-semibold">{printPayment.invoiceNumber}</p>
              </div>
              <button onClick={() => setPrintPayment(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Billed To:</span>
                <strong className="text-slate-900 text-right">{printPayment.institutionName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Plan &amp; Cycle:</span>
                <strong>{printPayment.planName} ({printPayment.billingCycle})</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode:</span>
                <strong>{printPayment.paymentMode} {printPayment.transactionRef ? `(${printPayment.transactionRef})` : ''}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Paid Date:</span>
                <span className="font-mono">{printPayment.paidOn}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Valid Until:</span>
                <strong className="font-mono text-emerald-700">{printPayment.extendedUntil}</strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                <span className="font-bold text-slate-800">Amount Paid:</span>
                <strong className="font-mono text-emerald-700">{formatINR(printPayment.amountPaise)}</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 print:hidden">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-700 text-white rounded-lg font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

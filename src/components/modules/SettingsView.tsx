'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import { formatINR } from '@/lib/finance';
import { FinancialYearModal } from '@/components/modals/FinancialYearModal';
import {
  downloadLocalStorageBackupJson,
  exportLocalStorageErpBundle,
} from '@/lib/migration/localStorageExport';
import { Building, Palette, Save, ShieldCheck, Calendar, History, ArrowUpRight, Download, UploadCloud } from 'lucide-react';

export const SettingsView: React.FC = () => {
  const { currentInstitution, viewingSession, switchViewingSession, setCurrentInstitution, refreshInstitution } = useAuth();
  const [isFyModalOpen, setIsFyModalOpen] = useState(false);
  const [fySuccessMsg, setFySuccessMsg] = useState('');
  const [migrationStatus, setMigrationStatus] = useState('');
  const [, setLocalTick] = useState(0);

  const [instName, setInstName] = useState(currentInstitution.name);
  const [legalName, setLegalName] = useState(currentInstitution.legalName || '');
  const [board, setBoard] = useState(currentInstitution.affiliationBoard || '');
  const [phone, setPhone] = useState(currentInstitution.contactPhone);
  const [email, setEmail] = useState(currentInstitution.contactEmail);
  const [address, setAddress] = useState(currentInstitution.address.line1);
  const [city, setCity] = useState(currentInstitution.address.city);
  const [state, setState] = useState(currentInstitution.address.state);
  const [primaryColor, setPrimaryColor] = useState(currentInstitution.branding.primaryColor);
  const [isSaved, setIsSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = erpStore.updateInstitution(currentInstitution.id, {
      name: instName,
      legalName,
      affiliationBoard: board,
      contactPhone: phone,
      contactEmail: email,
      address: {
        ...currentInstitution.address,
        line1: address,
        city,
        state
      },
      branding: {
        ...currentInstitution.branding,
        primaryColor
      }
    });
    if (updated) {
      setCurrentInstitution(updated);
    }
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl font-bold font-headline text-slate-900">Institution Settings & Custom Branding</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure school metadata, address, contact details, receipt numbering & portal colors
          </p>
        </div>
        <button
          onClick={handleSave}
          className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-600 transition-colors shadow-xs"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{isSaved ? '✓ Settings Saved' : 'Save Changes'}</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        {/* Box 1: Institution Profile */}
        <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm font-headline pb-2 border-b border-slate-100 flex items-center gap-2">
            <Building className="w-4 h-4 text-blue-600" />
            <span>Institution Profile & Affiliation</span>
          </h3>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Display Name</label>
            <input
              type="text"
              value={instName}
              onChange={(e) => setInstName(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Legal Entity / Society Name</label>
            <input
              type="text"
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Affiliation Board</label>
            <input
              type="text"
              value={board}
              onChange={(e) => setBoard(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Official Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Helpline Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Box 2: Address & Branding */}
        <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm font-headline pb-2 border-b border-slate-100 flex items-center gap-2">
            <Palette className="w-4 h-4 text-purple-600" />
            <span>Campus Address & Theme Customization</span>
          </h3>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Campus Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">State</label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Primary Theme Color</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-10 h-10 p-0 rounded border border-slate-200 cursor-pointer"
              />
              <span className="font-mono text-slate-700 font-bold">{primaryColor}</span>
            </div>
          </div>

          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 text-[11px] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Subdomain: <strong className="font-mono">{currentInstitution.slug}.educore.in</strong> (Active SSL)</span>
          </div>
        </div>
      </form>

      {/* Box 3: Financial & Academic Year Rollover */}
      <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-slate-900 text-sm font-headline">
                  Financial &amp; Academic Session Rollover
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
                  Active: {currentInstitution.academicSession || '2026-2027'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Start a new financial / academic year (e.g. 2027-2028) while keeping teachers, classes, subjects, timetable, and fee configurations intact and starting with an empty student list for fresh admissions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsFyModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-xs shrink-0"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Change Financial Year</span>
          </button>
        </div>

        {fySuccessMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
            {fySuccessMsg}
          </div>
        )}

        {currentInstitution.sessionHistory && currentInstitution.sessionHistory.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              <History className="w-3.5 h-3.5 text-slate-500" />
              <span>Archived Closed Sessions</span>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 text-[11px]">
                  <tr>
                    <th className="py-2 px-3">Session</th>
                    <th className="py-2 px-3">Closed On</th>
                    <th className="py-2 px-3">Archived Students</th>
                    <th className="py-2 px-3">Recorded Collection</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentInstitution.sessionHistory.map((hist, idx) => {
                    const isViewing = viewingSession === hist.session;
                    return (
                      <tr key={`${hist.session}-${idx}`} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-bold text-slate-900">{hist.session}</td>
                        <td className="py-2 px-3 text-slate-600">{hist.closedAt}</td>
                        <td className="py-2 px-3 text-slate-700">{hist.archivedStudentsCount}</td>
                        <td className="py-2 px-3 font-semibold text-emerald-700">
                          {formatINR(hist.archivedCollectionPaise)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {isViewing ? (
                            <button
                              type="button"
                              onClick={() => switchViewingSession(null)}
                              className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 font-semibold hover:bg-amber-200 transition-colors"
                            >
                              Return to {currentInstitution.academicSession || '2026-2027'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => switchViewingSession(hist.session)}
                              className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100 transition-colors"
                            >
                              View Old Data
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <FinancialYearModal
        isOpen={isFyModalOpen}
        onClose={() => setIsFyModalOpen(false)}
        institution={currentInstitution}
        onSuccess={async (newSession) => {
          await refreshInstitution();
          setFySuccessMsg(`Financial & Academic session switched cleanly to ${newSession}. Teachers, classes, subjects, timetable, and fee configurations were carried forward; student enrollments are ready for new ${newSession} admissions.`);
          setLocalTick(t => t + 1);
          setTimeout(() => setFySuccessMsg(''), 8000);
        }}
      />

      {/* Legacy Browser Storage Safe Backup & PostgreSQL Import */}
      <div className="p-6 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-900 text-sm font-headline flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Neon Cloud Backup &amp; Legacy Browser Data Migration</span>
            </h3>
            <p className="text-slate-500 mt-0.5">
              Safely export any existing browser localStorage records to JSON or import your verified tenant records into Neon PostgreSQL.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadLocalStorageBackupJson();
                setMigrationStatus('Downloaded local browser backup JSON file safely.');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download JSON Backup</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const bundle = exportLocalStorageErpBundle();
                if (!bundle) {
                  setMigrationStatus('No local browser storage available in this session.');
                  return;
                }
                const res = await fetch('/api/erp/import-local', {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  credentials: 'include',
                  body: JSON.stringify({
                    institutionId: currentInstitution.id,
                    data: bundle.data,
                  }),
                });
                const payload = await res.json();
                if (!res.ok) {
                  setMigrationStatus(payload.error || 'Import failed.');
                  return;
                }
                await refreshInstitution();
                setMigrationStatus(
                  `Migrated cleanly: ${payload.summary.teachersImported} teachers, ${payload.summary.classesImported} classes, ${payload.summary.studentsImported} students.`
                );
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-600 cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Sync Local Records to Neon</span>
            </button>
          </div>
        </div>
        {migrationStatus && (
          <p className="text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-medium">
            {migrationStatus}
          </p>
        )}
      </div>
    </div>
  );
};

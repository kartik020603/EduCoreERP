'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { erpStore } from '@/lib/data/store';
import {
  Search,
  Bell,
  School,
  LogOut,
  ShieldCheck,
  Calendar,
  ChevronDown,
  History,
  Check,
  ArrowUpRight
} from 'lucide-react';

interface TopNavBarProps {
  onSearch?: (query: string) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({ setActiveTab }) => {
  const { currentUser, currentInstitution, viewingSession, switchViewingSession, logout } = useAuth();
  const [isYearMenuOpen, setIsYearMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsYearMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!currentUser) return null;

  const isSuperAdmin = currentUser.role === 'SUPER_ADMIN';
  const isStudentAccount = currentUser.role === 'STUDENT' || currentUser.role === 'PARENT';
  const liveSession = currentInstitution.academicSession || '2026-2027';
  const displayedSession = viewingSession || liveSession;
  const isViewingArchive = Boolean(viewingSession);
  const archives = isSuperAdmin || isStudentAccount ? [] : erpStore.getSessionArchives(currentInstitution.id);
  const canManageSession =
    currentUser.role === 'INSTITUTION_ADMIN' || currentUser.role === 'PRINCIPAL';

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-6 bg-white border-b border-slate-200">
      {/* Left: Authenticated Brand / Locked Institution Workspace */}
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-10 h-10 font-bold text-white bg-blue-700 rounded-lg shadow-sm shrink-0">
          {isSuperAdmin ? <ShieldCheck className="w-6 h-6" /> : <School className="w-6 h-6" />}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold tracking-tight text-slate-900 text-base font-headline">
              {isSuperAdmin
                ? 'EduCore Platform Control Plane'
                : currentInstitution.name.split('-')[0].trim()}
            </span>

            {isSuperAdmin ? (
              <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                OWNER CONSOLE
              </span>
            ) : isStudentAccount ? (
              <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {displayedSession}
              </span>
            ) : (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsYearMenuOpen(!isYearMenuOpen)}
                  title="Switch or view Financial / Academic Year"
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
                    isViewingArchive
                      ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                      : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                  }`}
                >
                  <Calendar className="w-3 h-3" />
                  <span>{isViewingArchive ? `${displayedSession} (Old)` : displayedSession}</span>
                  <ChevronDown className="w-3 h-3" />
                </button>

                {isYearMenuOpen && (
                  <div className="absolute left-0 mt-2 w-64 bg-white rounded-xl border border-slate-200 shadow-xl py-2 z-50 text-xs">
                    <div className="px-3 py-1.5 border-b border-slate-100">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Financial / Academic Session
                      </p>
                    </div>

                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          switchViewingSession(null);
                          setIsYearMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 flex items-center justify-between text-left hover:bg-slate-50 transition-colors ${
                          !isViewingArchive ? 'bg-blue-50/70 text-blue-800 font-semibold' : 'text-slate-700'
                        }`}
                      >
                        <div>
                          <div className="font-semibold">{liveSession}</div>
                          <div className="text-[10px] text-emerald-700 font-medium">Current Active Year</div>
                        </div>
                        {!isViewingArchive && <Check className="w-4 h-4 text-blue-700 shrink-0" />}
                      </button>

                      {archives.length > 0 && (
                        <>
                          <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <History className="w-3 h-3" />
                            <span>Old Financial Years</span>
                          </div>
                          {archives.map((arch) => {
                            const selected = viewingSession === arch.session;
                            return (
                              <button
                                key={arch.id}
                                type="button"
                                onClick={() => {
                                  switchViewingSession(arch.session);
                                  setIsYearMenuOpen(false);
                                }}
                                className={`w-full px-3 py-2 flex items-center justify-between text-left hover:bg-amber-50/70 transition-colors ${
                                  selected ? 'bg-amber-50 text-amber-900 font-semibold' : 'text-slate-700'
                                }`}
                              >
                                <div>
                                  <div className="font-semibold">{arch.session}</div>
                                  <div className="text-[10px] text-slate-500">
                                    Archived • {arch.students.length} students
                                  </div>
                                </div>
                                {selected && <Check className="w-4 h-4 text-amber-700 shrink-0" />}
                              </button>
                            );
                          })}
                        </>
                      )}
                    </div>

                    {canManageSession && (
                      <div className="pt-1 mt-1 border-t border-slate-100 px-2">
                        <button
                          type="button"
                          onClick={() => {
                            switchViewingSession(null);
                            setActiveTab('settings');
                            setIsYearMenuOpen(false);
                          }}
                          className="w-full px-2 py-1.5 rounded-lg text-[11px] font-semibold text-blue-700 hover:bg-blue-50 flex items-center justify-between transition-colors"
                        >
                          <span>Start New Financial Year</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
          <p className="text-xs text-slate-500 truncate max-w-[320px]">
            {isSuperAdmin
              ? 'Manage Colleges, Subscriptions, Renewals & Payments'
              : `${currentInstitution.name} • ${currentInstitution.address.city}`}
          </p>
        </div>
      </div>

      {/* Middle: Search */}
      {!isSuperAdmin && !isStudentAccount && (
        <div className="hidden md:flex items-center flex-1 max-w-sm mx-4">
          <div className="relative w-full">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search students, roll #, receipts..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white text-slate-900"
            />
          </div>
        </div>
      )}

      {/* Right: Static Verified Role Pill, User Profile & Logout */}
      <div className="flex items-center gap-3">
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>{currentUser.role.replace('_', ' ')}</span>
        </div>

        <button className="relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors">
          <Bell className="w-4 h-4" />
        </button>

        {/* User Profile */}
        <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs border border-blue-300 shrink-0">
            {currentUser.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
          </div>
          <div className="hidden lg:block text-left">
            <p className="text-xs font-semibold text-slate-900 leading-tight">{currentUser.fullName}</p>
            <p className="text-[10px] text-slate-500">{currentUser.loginId || currentUser.email}</p>
          </div>
        </div>

        {/* Logout CTA */}
        <button
          onClick={logout}
          title="Sign Out"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};

'use client';

import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { 
  LayoutDashboard, 
  Users, 
  Layers, 
  Receipt, 
  CalendarCheck, 
  GraduationCap, 
  Clock, 
  BellRing, 
  Settings, 
  ShieldAlert, 
  Smartphone, 
  UserPlus, 
  LifeBuoy,
  UserCheck,
  LogOut
} from 'lucide-react';

interface SideNavBarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenAdmissionModal?: () => void;
}

export const SideNavBar: React.FC<SideNavBarProps> = ({ 
  activeTab, 
  setActiveTab,
  onOpenAdmissionModal 
}) => {
  const { currentUser, logout } = useAuth();

  if (!currentUser) return null;

  const isSuperAdmin = currentUser.role === 'SUPER_ADMIN';

  const allAcademicItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT', 'TEACHER'] },
    { id: 'students', label: 'Students & Admissions', icon: Users, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT', 'TEACHER'] },
    { id: 'teachers', label: 'Faculty & Teachers', icon: UserCheck, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL'] },
    { id: 'classes', label: 'Classes & Batches', icon: Layers, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'] },
    { id: 'fees', label: 'Fee & Receipts', icon: Receipt, roles: ['INSTITUTION_ADMIN', 'ACCOUNTANT'] },
    { id: 'attendance', label: 'Attendance Tracker', icon: CalendarCheck, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'] },
    { id: 'exams', label: 'Exams & Report Cards', icon: GraduationCap, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'] },
    { id: 'timetable', label: 'Timetable & Conflicts', icon: Clock, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'] },
    { id: 'notices', label: 'Notices & Homework', icon: BellRing, roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'] },
    { id: 'portals', label: 'Student & Parent Portal', icon: Smartphone, roles: ['INSTITUTION_ADMIN', 'PARENT', 'STUDENT', 'TEACHER'] },
    { id: 'settings', label: 'Institution Settings', icon: Settings, roles: ['INSTITUTION_ADMIN'] },
  ];

  const visibleNavItems = allAcademicItems.filter(item => item.roles.includes(currentUser.role));
  const canAdmitStudent =
    !isSuperAdmin &&
    (currentUser.role === 'INSTITUTION_ADMIN' || currentUser.role === 'PRINCIPAL');

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col justify-between shrink-0 border-r border-slate-800">
      {/* Upper Navigation Links */}
      <div className="py-4">
        {/* Quick Enroll CTA (Authorized Institution Staff Only) */}
        {onOpenAdmissionModal && canAdmitStudent && (
          <div className="px-4 mb-4">
            <button
              onClick={onOpenAdmissionModal}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors shadow-sm"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ New Admission</span>
            </button>
          </div>
        )}

        {/* Platform Owner SaaS Control Plane (Strictly SUPER_ADMIN only) */}
        {isSuperAdmin ? (
          <div>
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-rose-400 flex items-center justify-between">
              <span>Platform Owner Console</span>
              <span className="text-[9px] bg-rose-950 text-rose-300 px-1.5 py-0.5 rounded border border-rose-800">
                Owner
              </span>
            </div>
            <nav className="space-y-1 px-2">
              <button
                onClick={() => setActiveTab('super-admin')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors text-left ${
                  activeTab === 'super-admin'
                    ? 'bg-rose-700 text-white font-semibold shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <ShieldAlert className="w-4 h-4 text-rose-300" />
                <span>Colleges, Plans &amp; Payments</span>
              </button>
            </nav>
          </div>
        ) : (
          <>
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Academic ERP Modules
            </div>

            <nav className="space-y-1 px-2">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-medium rounded-lg transition-colors text-left ${
                      isActive
                        ? 'bg-blue-700 text-white shadow-xs font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </>
        )}
      </div>

      {/* Bottom Footer Info */}
      <div className="p-4 border-t border-slate-800 text-xs space-y-3">
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
        <div className="flex items-center gap-2 text-slate-400">
          <LifeBuoy className="w-4 h-4 text-slate-400" />
          <span>EduCore ERP SaaS</span>
        </div>
        <p className="text-[11px] text-slate-500">
          Support: +91 8410617268
        </p>
      </div>
    </aside>
  );
};

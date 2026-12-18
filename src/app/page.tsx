'use client';

import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { MainWebsite } from '@/components/marketing/MainWebsite';
import { LoginPage } from '@/components/auth/LoginPage';
import { TopNavBar } from '@/components/layout/TopNavBar';
import { SideNavBar } from '@/components/layout/SideNavBar';
import { InstitutionAdminDashboard } from '@/components/dashboard/InstitutionAdminDashboard';
import { SuperAdminDashboard } from '@/components/dashboard/SuperAdminDashboard';
import { StudentManagementView } from '@/components/modules/StudentManagementView';
import { TeachersView } from '@/components/modules/TeachersView';
import { FeeManagementView } from '@/components/modules/FeeManagementView';
import { AttendanceView } from '@/components/modules/AttendanceView';
import { ExaminationView } from '@/components/modules/ExaminationView';
import { TimetableManagementView } from '@/components/modules/TimetableManagementView';
import { ClassesView } from '@/components/modules/ClassesView';
import { NoticesView } from '@/components/modules/NoticesView';
import { PortalsView } from '@/components/modules/PortalsView';
import { SettingsView } from '@/components/modules/SettingsView';
import { AdmissionModal } from '@/components/modals/AdmissionModal';
import { PaymentModal } from '@/components/modals/PaymentModal';
import { ReceiptModal } from '@/components/modals/ReceiptModal';
import { FeeTransaction } from '@/types/erp.types';

function ErpAppContent() {
  const { currentInstitution, currentUser, viewingSession, switchViewingSession, isAuthReady, refreshInstitution } = useAuth();
  const [loginMode, setLoginMode] = useState<'INSTITUTE' | 'STUDENT' | null>(null);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [dataVersion, setDataVersion] = useState<number>(0);

  // Modals state
  const [isAdmissionOpen, setIsAdmissionOpen] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentStudentId, setPaymentStudentId] = useState<string | undefined>(undefined);
  const [selectedReceiptTx, setSelectedReceiptTx] = useState<FeeTransaction | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  // Enforce landing tab matching authenticated user role
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'SUPER_ADMIN') {
      setActiveTab('super-admin');
    } else if (currentUser.role === 'PARENT' || currentUser.role === 'STUDENT') {
      setActiveTab('portals');
    } else {
      setActiveTab('dashboard');
    }
  }, [currentUser?.id]);

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-[#f8f9ff] flex items-center justify-center text-xs text-slate-500">
        Loading EduCore ERP...
      </div>
    );
  }

  // Unauthenticated state -> Show Main Marketing Website or Login Portal
  if (!currentUser) {
    if (loginMode) {
      return (
        <LoginPage
          initialMode={loginMode}
          onBackToWebsite={() => setLoginMode(null)}
          onLoginSuccess={(role) => {
            setLoginMode(null);
            if (role === 'SUPER_ADMIN') {
              setActiveTab('super-admin');
            } else if (role === 'PARENT' || role === 'STUDENT') {
              setActiveTab('portals');
            } else {
              setActiveTab('dashboard');
            }
          }}
        />
      );
    }
    return (
      <MainWebsite
        onOpenLogin={() => setLoginMode('INSTITUTE')}
        onOpenStudentLogin={() => setLoginMode('STUDENT')}
      />
    );
  }

  const handleOpenAdmission = () => {
    setIsAdmissionOpen(true);
  };

  const handleOpenPayment = (studentId?: string) => {
    setPaymentStudentId(studentId);
    setIsPaymentOpen(true);
  };

  const handlePaymentSuccess = async (tx: FeeTransaction) => {
    setSelectedReceiptTx(tx);
    setIsReceiptOpen(true);
    await refreshInstitution();
    setDataVersion(v => v + 1);
  };

  const handleOpenReceipt = (tx: FeeTransaction) => {
    setSelectedReceiptTx(tx);
    setIsReceiptOpen(true);
  };

  const isSuperAdmin = currentUser.role === 'SUPER_ADMIN';
  const isStudentAccount = currentUser.role === 'STUDENT' || currentUser.role === 'PARENT';

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 font-sans">
      {/* 1. Left Sidebar Navigation */}
      <SideNavBar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenAdmissionModal={handleOpenAdmission}
      />

      {/* 2. Main Application Body */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Top Header */}
        <TopNavBar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />

        {/* Past Financial Year Switcher Banner */}
        {!isSuperAdmin && !isStudentAccount && viewingSession && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-900">
              <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 font-bold text-[10px] uppercase tracking-wide">
                Previous Year
              </span>
              <span>
                Managing Financial Year <strong>{viewingSession}</strong> — View and update students, teachers, classes, fees &amp; timetable for {viewingSession}.
              </span>
            </div>
            <button
              type="button"
              onClick={() => switchViewingSession(null)}
              className="px-3 py-1 rounded-lg bg-amber-900 text-white font-semibold hover:bg-amber-800 transition-colors shrink-0 cursor-pointer"
            >
              Return to {currentInstitution.academicSession || '2026-2027'}
            </button>
          </div>
        )}

        {/* Scrollable View Container */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div key={`${currentInstitution.id}-${viewingSession || currentInstitution.academicSession || '2026-2027'}-${dataVersion}`} className="max-w-7xl mx-auto">
            {isSuperAdmin ? (
              <SuperAdminDashboard />
            ) : (
              <>
                {activeTab === 'dashboard' && (
                  <InstitutionAdminDashboard
                    onOpenAdmissionModal={handleOpenAdmission}
                    onOpenPaymentModal={handleOpenPayment}
                    onOpenReceiptModal={handleOpenReceipt}
                    setActiveTab={setActiveTab}
                  />
                )}

                {activeTab === 'students' && (
                  <StudentManagementView
                    onOpenAdmissionModal={handleOpenAdmission}
                    onOpenPaymentModal={handleOpenPayment}
                  />
                )}

                {activeTab === 'teachers' && <TeachersView />}

                {activeTab === 'classes' && <ClassesView />}

                {activeTab === 'fees' && (
                  <FeeManagementView
                    onOpenPaymentModal={handleOpenPayment}
                    onOpenReceiptModal={handleOpenReceipt}
                  />
                )}

                {activeTab === 'attendance' && <AttendanceView />}

                {activeTab === 'exams' && <ExaminationView />}

                {activeTab === 'timetable' && <TimetableManagementView />}

                {activeTab === 'notices' && <NoticesView />}

                {activeTab === 'portals' && (
                  <PortalsView
                    onOpenPaymentModal={handleOpenPayment}
                    onOpenReceiptModal={handleOpenReceipt}
                    setActiveTab={setActiveTab}
                  />
                )}

                {activeTab === 'settings' && <SettingsView />}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Global Modals (Scoped Strictly to Authenticated Institution) */}
      {!isSuperAdmin && (
        <>
          <AdmissionModal
            key={`adm-${currentInstitution.id}-${dataVersion}`}
            institutionId={currentInstitution.id}
            isOpen={isAdmissionOpen}
            onClose={() => setIsAdmissionOpen(false)}
            onStudentAdded={async (newStudent) => {
              await refreshInstitution();
              setDataVersion(v => v + 1);
              alert(`Student ${newStudent.firstName} ${newStudent.lastName} successfully enrolled with Admission #${newStudent.admissionNumber}!`);
            }}
          />

          <PaymentModal
            institutionId={currentInstitution.id}
            initialStudentId={paymentStudentId}
            isOpen={isPaymentOpen}
            onClose={() => setIsPaymentOpen(false)}
            onPaymentSuccess={handlePaymentSuccess}
          />

          <ReceiptModal
            transaction={selectedReceiptTx}
            institution={currentInstitution}
            isOpen={isReceiptOpen}
            onClose={() => setIsReceiptOpen(false)}
          />
        </>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <AuthProvider>
      <ErpAppContent />
    </AuthProvider>
  );
}

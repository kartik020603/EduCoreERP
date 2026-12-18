'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Institution } from '@/types/erp.types';
import { SEED_INSTITUTIONS, erpStore } from '@/lib/data/store';

interface AuthContextType {
  currentUser: User | null;
  currentInstitution: Institution;
  viewingSession: string | null;
  isAuthReady: boolean;
  setCurrentInstitution: (inst: Institution) => void;
  refreshInstitution: () => void;
  switchViewingSession: (session: string | null) => void;
  login: (identifier: string, password: string) => { success: boolean; user?: User; error?: string };
  loginStudent: (institutionId: string, identifier: string, password: string) => { success: boolean; user?: User; error?: string };
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentInstitution, setCurrentInstitutionState] = useState<Institution>(SEED_INSTITUTIONS[0]);
  const [viewingSession, setViewingSession] = useState<string | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);

  useEffect(() => {
    try {
      const storedUserId = localStorage.getItem('educore_auth_user_id');
      if (storedUserId) {
        const found = erpStore.getUserById(storedUserId);
        if (found && found.isActive !== false) {
          if (found.role === 'SUPER_ADMIN' || found.isSuperAdmin) {
            setCurrentUser(found);
            const allInsts = erpStore.getInstitutions();
            if (allInsts[0]) setCurrentInstitutionState({ ...allInsts[0] });
          } else {
            const inst = found.institutionId
              ? erpStore.getInstitutionById(found.institutionId)
              : found.institutionSlug
              ? erpStore.getInstitutionBySlug(found.institutionSlug)
              : undefined;
            if (inst && inst.isActive && inst.subscription.status !== 'EXPIRED') {
              setCurrentUser(found);
              setCurrentInstitutionState({ ...inst });
            } else {
              localStorage.removeItem('educore_auth_user_id');
            }
          }
        }
      }
    } catch {
      // Ignore localStorage read errors
    } finally {
      setIsAuthReady(true);
    }
  }, []);

  const setCurrentInstitution = (inst: Institution) => {
    // Only Super Admin may inspect/select institutions in the SaaS console
    setCurrentInstitutionState({ ...inst });
    try {
      localStorage.setItem('educore_current_inst_slug', inst.slug);
    } catch {}
  };

  const refreshInstitution = () => {
    const latest = erpStore.getInstitutionById(currentInstitution.id);
    if (latest) {
      setCurrentInstitutionState({ ...latest });
      setViewingSession(erpStore.getViewingSession(latest.id));
    }
  };

  const switchViewingSession = (session: string | null) => {
    erpStore.setViewingSession(currentInstitution.id, session);
    setViewingSession(erpStore.getViewingSession(currentInstitution.id));
  };

  const login = (identifier: string, password: string): { success: boolean; user?: User; error?: string } => {
    const result = erpStore.authenticate(identifier, password);
    if (!result.success || !result.user) {
      return { success: false, error: result.error || 'Authentication failed' };
    }

    setCurrentUser(result.user);
    if (result.institution) {
      erpStore.setViewingSession(result.institution.id, null);
      setViewingSession(null);
      setCurrentInstitutionState({ ...result.institution });
    } else if (result.user.role === 'SUPER_ADMIN') {
      const firstInst = erpStore.getInstitutions()[0];
      if (firstInst) setCurrentInstitutionState({ ...firstInst });
    }

    try {
      localStorage.setItem('educore_auth_user_id', result.user.id);
    } catch {}

    return { success: true, user: result.user };
  };

  const loginStudent = (
    institutionId: string,
    identifier: string,
    password: string
  ): { success: boolean; user?: User; error?: string } => {
    const result = erpStore.authenticateStudent(institutionId, identifier, password);
    if (!result.success || !result.user || !result.institution) {
      return { success: false, error: result.error || 'Student authentication failed' };
    }

    setCurrentUser(result.user);
    setCurrentInstitutionState({ ...result.institution });
    setViewingSession(erpStore.getViewingSession(result.institution.id));

    try {
      localStorage.setItem('educore_auth_user_id', result.user.id);
    } catch {}

    return { success: true, user: result.user };
  };

  const logout = () => {
    erpStore.setViewingSession(currentInstitution.id, null);
    setViewingSession(null);
    setCurrentUser(null);
    try {
      localStorage.removeItem('educore_auth_user_id');
    } catch {}
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentInstitution,
        viewingSession,
        isAuthReady,
        setCurrentInstitution,
        refreshInstitution,
        switchViewingSession,
        login,
        loginStudent,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

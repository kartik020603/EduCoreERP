'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole, Institution } from '@/types/erp.types';
import { SEED_INSTITUTIONS, erpStore } from '@/lib/data/store';

interface AuthResult {
  success: boolean;
  user?: User;
  error?: string;
}

interface AuthContextType {
  currentUser: User | null;
  currentInstitution: Institution;
  viewingSession: string | null;
  isAuthReady: boolean;
  setCurrentInstitution: (inst: Institution) => void;
  refreshInstitution: () => Promise<void>;
  switchViewingSession: (session: string | null) => Promise<void>;
  login: (identifier: string, password: string) => Promise<AuthResult>;
  loginStudent: (institutionId: string, identifier: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function fetchVerifiedWorkspace(institutionId?: string | null, session?: string | null) {
  const qs = new URLSearchParams();
  if (institutionId) qs.set('institutionId', institutionId);
  if (session) qs.set('session', session);
  const query = qs.toString();
  const res = await fetch(`/api/erp/workspace${query ? `?${query}` : ''}`, {
    credentials: 'include',
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    workspace?: Parameters<typeof erpStore.hydrateFromServerWorkspace>[0];
  };
  if (data.workspace) {
    erpStore.hydrateFromServerWorkspace(data.workspace);
    return data.workspace.institution;
  }
  return null;
}

function mapMeResponseToUser(meData: {
  user: {
    id: string;
    email: string;
    loginId?: string | null;
    fullName: string;
    isSuperAdmin?: boolean;
    institutionId?: string | null;
    institutionSlug?: string | null;
    roleCode: string;
    studentId?: string | null;
  };
}): User {
  const u = meData.user;
  return {
    id: u.id,
    loginId: u.loginId || undefined,
    email: u.email,
    fullName: u.fullName,
    role: (u.roleCode as UserRole) || 'INSTITUTION_ADMIN',
    institutionId: u.institutionId || undefined,
    institutionSlug: u.institutionSlug || undefined,
    studentId: u.studentId || undefined,
    isSuperAdmin: Boolean(u.isSuperAdmin),
    isActive: true,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentInstitution, setCurrentInstitutionState] = useState<Institution>(SEED_INSTITUTIONS[0]);
  const [viewingSession, setViewingSession] = useState<string | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);

  const hydrateSessionFromServer = useCallback(
    async (requestedInstId?: string | null, session?: string | null): Promise<User | null> => {
      const qs = requestedInstId ? `?institutionId=${encodeURIComponent(requestedInstId)}` : '';
      const meRes = await fetch(`/api/me${qs}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!meRes.ok) {
        setCurrentUser(null);
        return null;
      }

      const meData = await meRes.json();
      const verifiedUser = mapMeResponseToUser(meData);
      setCurrentUser(verifiedUser);

      const targetInstId = verifiedUser.institutionId || meData.memberships?.[0]?.institutionId || null;
      if (targetInstId) {
        const inst = await fetchVerifiedWorkspace(targetInstId, session);
        if (inst) {
          setCurrentInstitutionState({ ...inst });
          setViewingSession(session && session !== inst.academicSession ? session : null);
        }
      }
      return verifiedUser;
    },
    []
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await hydrateSessionFromServer();
      } catch {
        if (active) setCurrentUser(null);
      } finally {
        if (active) setIsAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrateSessionFromServer]);

  const setCurrentInstitution = (inst: Institution) => {
    setCurrentInstitutionState({ ...inst });
    if (currentUser?.isSuperAdmin) {
      void fetchVerifiedWorkspace(inst.id, null).then((loaded) => {
        if (loaded) setCurrentInstitutionState({ ...loaded });
      });
    }
  };

  const refreshInstitution = async () => {
    const inst = await fetchVerifiedWorkspace(currentInstitution.id, viewingSession);
    if (inst) {
      setCurrentInstitutionState({ ...inst });
      setViewingSession(
        viewingSession && viewingSession !== inst.academicSession ? viewingSession : null
      );
    }
  };

  const switchViewingSession = async (session: string | null) => {
    const activeName = currentInstitution.academicSession || '2026-2027';
    const nextViewing = !session || session === activeName ? null : session;
    erpStore.setViewingSession(currentInstitution.id, nextViewing);
    setViewingSession(nextViewing);
    const inst = await fetchVerifiedWorkspace(currentInstitution.id, nextViewing);
    if (inst) {
      setCurrentInstitutionState({ ...inst });
    }
  };

  const login = async (identifier: string, password: string): Promise<AuthResult> => {
    const cleanId = identifier.trim();
    const isEmail = cleanId.includes('@');
    const endpoint = isEmail ? '/api/auth/sign-in/email' : '/api/auth/sign-in/username';
    const payload = isEmail
      ? { email: cleanId.toLowerCase(), password }
      : { username: cleanId.toLowerCase(), password };

    const authRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    if (!authRes.ok) {
      const errBody = await authRes.json().catch(() => ({}));
      return {
        success: false,
        error: errBody.message || errBody.error || 'Invalid Login ID / Email or Password.',
      };
    }

    const user = await hydrateSessionFromServer();
    if (!user) {
      return {
        success: false,
        error: 'Session verification failed. Please check your institution access.',
      };
    }
    return { success: true, user };
  };

  const loginStudent = async (
    institutionId: string,
    identifier: string,
    password: string
  ): Promise<AuthResult> => {
    const res = await fetch('/api/auth/student-login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        institutionId,
        studentUserId: identifier.trim(),
        password,
      }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return {
        success: false,
        error: errBody.error || errBody.message || 'Invalid Student User ID or Password.',
      };
    }

    const user = await hydrateSessionFromServer(institutionId);
    if (!user) {
      return { success: false, error: 'Unable to load student portal session.' };
    }
    return { success: true, user };
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });
    } catch {
      // Clear local session state even if network sign-out fails
    }
    setViewingSession(null);
    setCurrentUser(null);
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
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

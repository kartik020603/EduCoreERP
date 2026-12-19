import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { username } from 'better-auth/plugins/username';
import { getOwnerPool } from '@/lib/db/pool';

function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('BETTER_AUTH_SECRET is required in production.');
    }
    return 'educore-dev-fallback-secret-minimum-32-chars';
  }
  return secret;
}

function resolveBaseUrl(): string {
  if (process.env.BETTER_AUTH_URL?.trim()) {
    return process.env.BETTER_AUTH_URL.trim();
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`;
  }
  if (process.env.VERCEL_URL?.trim()) {
    return `https://${process.env.VERCEL_URL.trim()}`;
  }
  return 'http://localhost:3000';
}

function resolveTrustedOrigins(): string[] {
  const origins = new Set<string>(['http://localhost:3000']);
  if (process.env.BETTER_AUTH_URL?.trim()) origins.add(process.env.BETTER_AUTH_URL.trim());
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`);
  }
  if (process.env.VERCEL_URL?.trim()) {
    origins.add(`https://${process.env.VERCEL_URL.trim()}`);
  }
  return Array.from(origins);
}

function createBetterAuth() {
  return betterAuth({
    database: getOwnerPool(),
    secret: getAuthSecret(),
    baseURL: resolveBaseUrl(),
    trustedOrigins: resolveTrustedOrigins(),
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // 24 hours
    },
    plugins: [
      username({
        usernameValidator: (value) => /^[a-zA-Z0-9._-]+$/.test(value),
      }),
      nextCookies(),
    ],
  });
}

let authInstance: ReturnType<typeof createBetterAuth> | null = null;

export function getAuth(): ReturnType<typeof createBetterAuth> {
  if (!authInstance) {
    authInstance = createBetterAuth();
  }
  return authInstance;
}

export const auth = {
  get handler() {
    return getAuth().handler;
  },
  get api() {
    return getAuth().api;
  },
};

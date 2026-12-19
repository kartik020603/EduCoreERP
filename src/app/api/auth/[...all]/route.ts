import { NextResponse } from 'next/server';
import { toNextJsHandler } from 'better-auth/next-js';
import { getAuth } from '@/lib/auth';

const authHandler = toNextJsHandler({
  handler: async (req: Request) => {
    try {
      return await getAuth().handler(req);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Authentication service misconfigured.' },
        { status: 500 }
      );
    }
  },
});

export const { GET, POST } = authHandler;

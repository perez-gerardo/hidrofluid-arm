'use client';

import { useEffect } from 'react';
import { SessionProvider as NextAuthSessionProvider, useSession } from 'next-auth/react';
import { setApiAccessToken } from '@/lib/api';

function SessionSync() {
  const { data: session } = useSession();

  useEffect(() => {
    setApiAccessToken(session?.user?.accessToken ?? null);
  }, [session?.user?.accessToken]);

  return null;
}

export default function SessionProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextAuthSessionProvider
      refetchInterval={0}
      refetchOnWindowFocus={false}
      refetchWhenOffline={false}
    >
      <SessionSync />
      {children}
    </NextAuthSessionProvider>
  );
}

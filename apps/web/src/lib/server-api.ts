import { auth } from './auth';

const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

async function getToken(): Promise<string | null> {
  const session = await auth();
  return session?.user?.accessToken ?? null;
}

export async function serverFetch<T>(path: string): Promise<T | null> {
  const token = await getToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    // Unwrap the response envelope { exito, datos, timestamp }
    return (json?.datos ?? json) as T;
  } catch {
    return null;
  }
}

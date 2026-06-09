import axios from 'axios';
import { getSession, signOut } from 'next-auth/react';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const session = await getSession();
  if (session?.user?.accessToken) {
    config.headers.Authorization = `Bearer ${session.user.accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => {
    if (res.data?.datos !== undefined) res.data = res.data.datos;
    return res;
  },
  (error) => {
    if (error.response?.status === 401) {
      signOut({ callbackUrl: '/login' });
    }
    return Promise.reject(error);
  }
);

export default api;

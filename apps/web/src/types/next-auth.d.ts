import type { DefaultSession } from 'next-auth';
import type { Rol } from './domain';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      rol: Rol;
      accessToken: string;
      nombre?: string;
      apellido?: string;
      telefono?: string | null;
    } & DefaultSession['user'];
  }

  interface User {
    id: string;
    rol: Rol;
    accessToken: string;
    nombre: string;
    apellido: string;
    telefono?: string | null;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    rol: Rol;
    accessToken: string;
    nombre: string;
    apellido: string;
    telefono?: string | null;
  }
}

import type { DefaultSession } from 'next-auth';
import type { Rol } from './domain';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      rol: Rol;
      accessToken: string;
    } & DefaultSession['user'];
  }

  interface User {
    id: string;
    rol: Rol;
    accessToken: string;
    nombre: string;
    apellido: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    rol: Rol;
    accessToken: string;
    nombre: string;
    apellido: string;
  }
}

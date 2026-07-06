import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';

const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export const { handlers, signIn, signOut, auth } = NextAuth({
  secret: process.env.NEXTAUTH_SECRET,
  // Self-hosted en Railway (no Vercel): Auth.js v5 exige trustHost explícito en
  // producción o lanza "UntrustedHost" y rompe sesión/login (no se ve en `next dev`).
  trustHost: true,
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Contraseña', type: 'password' },
      },
      async authorize(credentials) {
        try {
          const email = String(credentials?.email ?? '');
          const password = String(credentials?.password ?? '');

          const res = await fetch(`${API_URL}/api/v1/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email,
              password,
            }),
          });

          if (!res.ok) return null;
          const json = await res.json();
          const { accessToken, usuario } = json.datos;
          return {
            id: usuario.id,
            email: usuario.email,
            nombre: usuario.nombre,
            apellido: usuario.apellido,
            telefono: usuario.telefono,
            rol: usuario.rol,
            accessToken,
          };
        } catch (error) {
          console.error('Error al iniciar sesion con API local:', error);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.rol = user.rol;
        token.accessToken = user.accessToken;
        token.nombre = user.nombre;
        token.apellido = user.apellido;
        token.telefono = user.telefono;
      }
      if (trigger === 'update' && session?.user) {
        token.nombre = session.user.nombre ?? token.nombre;
        token.apellido = session.user.apellido ?? token.apellido;
        token.telefono = session.user.telefono ?? token.telefono;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.rol = token.rol as import('@/types/domain').Rol;
      session.user.accessToken = token.accessToken as string;
      session.user.nombre = token.nombre as string;
      session.user.apellido = token.apellido as string;
      session.user.telefono = token.telefono as string | null;
      session.user.name = `${token.nombre as string} ${token.apellido as string}`;
      return session;
    },
  },
  pages: {
    signIn: '/login',
  },
});

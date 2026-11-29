import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';

// Mismo mapeo de permisos por módulo que apps/web/src/lib/navegacion.ts — la
// barra lateral solo oculta el enlace, no impide navegar directo por URL. Cualquier ruta no listada
// aquí (ej. /ordenes, /calendario) es accesible para todos los roles autenticados.
const RUTAS_RESTRINGIDAS: Record<string, string[]> = {
  '/dashboard': ['ADMIN', 'GERENTE'],
  '/clientes': ['ADMIN', 'GERENTE'],
  '/cotizaciones': ['ADMIN', 'GERENTE'],
  '/staff': ['ADMIN', 'GERENTE'],
  '/prospeccion': ['ADMIN', 'GERENTE'],
  '/agentes': ['ADMIN', 'GERENTE'],
  '/campanas': ['ADMIN', 'GERENTE'],
  '/meta-ads': ['ADMIN', 'GERENTE'],
  '/leads': ['ADMIN', 'GERENTE'],
  '/whatsapp': ['ADMIN', 'GERENTE'],
  '/configuracion': ['ADMIN', 'GERENTE'],
  '/obras': ['ADMIN', 'GERENTE'],
  '/asistente': ['ADMIN', 'GERENTE'],
  '/pagina-web': ['ADMIN', 'GERENTE'],
  '/imagenes': ['ADMIN', 'GERENTE'],
  '/correo': ['ADMIN', 'GERENTE'],
  '/cartera': ['ADMIN', 'GERENTE'],
  '/base-datos': ['ADMIN', 'GERENTE'],
};

export default auth((req) => {
  const isAuthenticated = !!req.auth;
  const isLoginPage = req.nextUrl.pathname === '/login';

  if (!isAuthenticated && !isLoginPage) {
    return NextResponse.redirect(new URL('/login', req.nextUrl.origin));
  }

  if (isAuthenticated && isLoginPage) {
    return NextResponse.redirect(new URL('/dashboard', req.nextUrl.origin));
  }

  if (isAuthenticated) {
    const rol = (req.auth?.user as { rol?: string } | undefined)?.rol;
    const base = '/' + (req.nextUrl.pathname.split('/')[1] ?? '');
    const rolesPermitidos = RUTAS_RESTRINGIDAS[base];
    if (rolesPermitidos && rol && !rolesPermitidos.includes(rol)) {
      return NextResponse.redirect(new URL('/ordenes', req.nextUrl.origin));
    }
  }
});

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|brand|images|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)'],
};

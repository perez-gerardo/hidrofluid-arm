import { Rol } from '@prisma/client';

// Payload que se codifica dentro del JWT
export interface JwtPayload {
  sub: string;   // ID del usuario
  email: string;
  rol: Rol;
}

// Objeto de usuario que queda disponible en req.user tras validar el JWT
export interface UsuarioAutenticado {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  telefono?: string | null;
  rol: Rol;
  activo: boolean;
}

// Respuesta del endpoint de login
export interface RespuestaLogin {
  accessToken: string;
  usuario: UsuarioAutenticado;
}

import { SetMetadata } from '@nestjs/common';
import { Rol } from '@prisma/client';

export const ROLES_KEY = 'roles';

// Decorador para restringir acceso por rol: @Roles(Rol.ADMIN, Rol.GERENTE)
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);

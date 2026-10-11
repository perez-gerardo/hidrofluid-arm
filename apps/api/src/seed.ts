import { randomBytes } from 'node:crypto';
import { PrismaClient, Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const ADMIN_EMAIL = 'admin@hidrofluid.com';
// Solo para desarrollo local. En producción esta clave no se usa nunca: estaba escrita en el repositorio
// y el seed corre en cada arranque de Render, así que cualquiera podía entrar como administrador.
const PASSWORD_DESARROLLO = 'Admin123!';

/** ADMIN_PASSWORD si está definida; en producción, una clave aleatoria; en desarrollo, la de siempre */
function passwordInicial(): { password: string; generada: boolean } {
  if (process.env.ADMIN_PASSWORD) return { password: process.env.ADMIN_PASSWORD, generada: false };
  if (process.env.NODE_ENV === 'production') {
    return { password: `${randomBytes(9).toString('base64url')}aA1`, generada: true };
  }
  return { password: PASSWORD_DESARROLLO, generada: false };
}

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });

  if (existing) {
    console.log('ℹ️  Admin ya existe, nada que hacer.');
    return;
  }

  const { password, generada } = passwordInicial();
  await prisma.user.create({
    data: {
      email: ADMIN_EMAIL,
      password: await bcrypt.hash(password, 10),
      nombre: 'Admin',
      apellido: 'Hidrofluid',
      rol: Rol.ADMIN,
      activo: true,
    },
  });

  if (generada) {
    console.log(`✅ Admin creado: ${ADMIN_EMAIL}`);
    console.log(`🔑 Contraseña inicial (se muestra una sola vez; cámbiala al entrar): ${password}`);
  } else if (process.env.ADMIN_PASSWORD) {
    console.log(`✅ Admin creado: ${ADMIN_EMAIL} (con la contraseña de ADMIN_PASSWORD)`);
  } else {
    console.log(`✅ Admin creado: ${ADMIN_EMAIL} / ${PASSWORD_DESARROLLO} (solo desarrollo)`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Error en seed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

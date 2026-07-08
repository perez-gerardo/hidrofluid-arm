import { PrismaClient, Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.user.findUnique({
    where: { email: 'admin@hidrofluid.com' },
  });

  if (!existing) {
    const hash = await bcrypt.hash('Admin123!', 10);
    await prisma.user.create({
      data: {
        email: 'admin@hidrofluid.com',
        password: hash,
        nombre: 'Admin',
        apellido: 'Hidrofluid',
        rol: Rol.ADMIN,
        activo: true,
      },
    });
    console.log('✅ Admin creado: admin@hidrofluid.com / Admin123!');
  } else {
    console.log('ℹ️  Admin ya existe, nada que hacer.');
  }
}

main()
  .catch((e) => {
    console.error('❌ Error en seed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

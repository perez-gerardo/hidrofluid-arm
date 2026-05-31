import { PrismaClient, Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL } },
});

async function main() {
  const hash = await bcrypt.hash('Admin123!', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@hidrofluid.com' },
    update: {},
    create: {
      email: 'admin@hidrofluid.com',
      password: hash,
      nombre: 'Gerardo',
      apellido: 'Perez',
      rol: Rol.ADMIN,
      activo: true,
    },
  });

  console.log('✅ Admin creado:', admin.email, '| Password: Admin123!');
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });

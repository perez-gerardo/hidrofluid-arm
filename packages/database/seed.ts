import { PrismaClient, Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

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

  console.log('✅ Admin creado:', admin.email);
  console.log('   Password: Admin123!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

import { PrismaClient, Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10;

async function main(): Promise<void> {
  console.log('🌱 Iniciando seed de la base de datos...');

  // Administrador principal
  const adminPassword = await bcrypt.hash('Admin123!', SALT_ROUNDS);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@hidrofluid.com' },
    update: {},
    create: {
      email: 'admin@hidrofluid.com',
      password: adminPassword,
      nombre: 'Gerardo',
      apellido: 'Perez',
      telefono: '999888777',
      rol: Rol.ADMIN,
    },
  });
  console.log(`✅ Admin creado: ${admin.email}`);

  // Gerente de operaciones
  const gerentePassword = await bcrypt.hash('Gerente123!', SALT_ROUNDS);
  const gerente = await prisma.user.upsert({
    where: { email: 'gerente@hidrofluid.com' },
    update: {},
    create: {
      email: 'gerente@hidrofluid.com',
      password: gerentePassword,
      nombre: 'Santiago',
      apellido: 'Salas',
      telefono: '988776655',
      rol: Rol.GERENTE,
    },
  });
  console.log(`✅ Gerente creado: ${gerente.email}`);

  // Técnico de demostración
  const tecnicoPassword = await bcrypt.hash('Tecnico123!', SALT_ROUNDS);
  const tecnico = await prisma.user.upsert({
    where: { email: 'tecnico@hidrofluid.com' },
    update: {},
    create: {
      email: 'tecnico@hidrofluid.com',
      password: tecnicoPassword,
      nombre: 'Carlos',
      apellido: 'Quispe',
      telefono: '977665544',
      rol: Rol.TECNICO,
    },
  });
  console.log(`✅ Técnico creado: ${tecnico.email}`);

  console.log('\n🎉 Seed completado exitosamente!');
  console.log('\n📋 Credenciales de acceso:');
  console.log('  Admin:   admin@hidrofluid.com   / Admin123!');
  console.log('  Gerente: gerente@hidrofluid.com / Gerente123!');
  console.log('  Técnico: tecnico@hidrofluid.com / Tecnico123!');
}

main()
  .catch((error) => {
    console.error('❌ Error en el seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

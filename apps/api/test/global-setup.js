// Corre UNA vez antes de toda la suite E2E (no por cada archivo .e2e-spec.ts).
// Siembra los usuarios base contra hidrofluid_test — nunca contra la base de desarrollo.
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env.test') });
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const PASSWORD = 'Test123!';

const USUARIOS = [
  { email: 'admin.e2e@hidrofluid.com', nombre: 'Admin', apellido: 'E2E', rol: 'ADMIN', activo: true },
  { email: 'gerente.e2e@hidrofluid.com', nombre: 'Gerente', apellido: 'E2E', rol: 'GERENTE', activo: true },
  { email: 'tecnico.e2e@hidrofluid.com', nombre: 'Tecnico', apellido: 'Uno', rol: 'TECNICO', activo: true },
  { email: 'tecnico2.e2e@hidrofluid.com', nombre: 'Tecnico', apellido: 'Dos', rol: 'TECNICO', activo: true },
  { email: 'inactivo.e2e@hidrofluid.com', nombre: 'Cuenta', apellido: 'Inactiva', rol: 'TECNICO', activo: false },
];

module.exports = async function globalSetup() {
  if (!/hidrofluid_test/.test(process.env.DATABASE_URL || '')) {
    throw new Error('DATABASE_URL no apunta a hidrofluid_test — abortando para no tocar otra base de datos.');
  }

  const prisma = new PrismaClient();
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  for (const usuario of USUARIOS) {
    await prisma.user.upsert({
      where: { email: usuario.email },
      update: { activo: usuario.activo, rol: usuario.rol },
      create: { ...usuario, password: passwordHash },
    });
  }

  await prisma.$disconnect();
};

// Carga las variables de entorno de la suite E2E antes de que Jest instancie cualquier módulo.
// Sin esto, PrismaService leería el DATABASE_URL de desarrollo (.env) en vez de hidrofluid_test.
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env.test') });

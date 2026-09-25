-- CreateEnum
CREATE TYPE "EtapaComercial" AS ENUM ('PROSPECTO', 'LEAD', 'CALIFICADO', 'CLIENTE', 'PERDIDO');

-- CreateEnum
CREATE TYPE "OrigenContacto" AS ENUM ('GEO', 'META_LEAD', 'WHATSAPP', 'REFERIDO', 'MANUAL');

-- CreateEnum
CREATE TYPE "TipoActividad" AS ENUM ('LLAMADA', 'VISITA', 'SEGUIMIENTO', 'REUNION');

-- CreateEnum
CREATE TYPE "EstadoActividad" AS ENUM ('PENDIENTE', 'HECHA', 'CANCELADA');

-- DropForeignKey
ALTER TABLE "contenido_marketing" DROP CONSTRAINT "contenido_marketing_ordenId_fkey";

-- DropForeignKey
ALTER TABLE "imagenes" DROP CONSTRAINT "imagenes_ordenId_fkey";

-- DropForeignKey
ALTER TABLE "publicaciones_red_social" DROP CONSTRAINT "publicaciones_red_social_contenidoId_fkey";

-- AlterTable
ALTER TABLE "clientes" ADD COLUMN     "distrito" TEXT,
ADD COLUMN     "etapa" "EtapaComercial" NOT NULL DEFAULT 'CLIENTE',
ADD COLUMN     "lat" DECIMAL(9,6),
ADD COLUMN     "lng" DECIMAL(9,6),
ADD COLUMN     "optInAt" TIMESTAMP(3),
ADD COLUMN     "origen" "OrigenContacto" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "osmId" TEXT,
ADD COLUMN     "primerContactoAt" TIMESTAMP(3),
ADD COLUMN     "puntaje" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "puntajeRazones" JSONB,
ADD COLUMN     "rubro" TEXT,
ADD COLUMN     "sitioWeb" TEXT,
ADD COLUMN     "ultimaRespuestaAt" TIMESTAMP(3),
ADD COLUMN     "whatsapp" TEXT,
ADD COLUMN     "whatsappOptIn" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "telefono" DROP NOT NULL;

-- DropTable
DROP TABLE "configuracion_agentes";

-- DropTable
DROP TABLE "contenido_marketing";

-- DropTable
DROP TABLE "imagenes";

-- DropTable
DROP TABLE "publicaciones_red_social";

-- DropEnum
DROP TYPE "EstadoContenido";

-- DropEnum
DROP TYPE "Plataforma";

-- DropEnum
DROP TYPE "TipoImagen";

-- DropEnum
DROP TYPE "TipoProveedorIa";

-- CreateTable
CREATE TABLE "busquedas_geo" (
    "id" TEXT NOT NULL,
    "ubicacion" TEXT NOT NULL,
    "rubro" TEXT NOT NULL,
    "lat" DECIMAL(9,6) NOT NULL,
    "lng" DECIMAL(9,6) NOT NULL,
    "radioMetros" INTEGER NOT NULL,
    "proveedor" TEXT NOT NULL DEFAULT 'OSM',
    "total" INTEGER NOT NULL,
    "resultados" JSONB NOT NULL,
    "creadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "busquedas_geo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "actividades" (
    "id" TEXT NOT NULL,
    "tipo" "TipoActividad" NOT NULL,
    "titulo" TEXT NOT NULL,
    "clienteId" TEXT,
    "responsableId" TEXT NOT NULL,
    "inicio" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3),
    "estado" "EstadoActividad" NOT NULL DEFAULT 'PENDIENTE',
    "notas" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "actividades_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "busquedas_geo_createdAt_idx" ON "busquedas_geo"("createdAt");

-- CreateIndex
CREATE INDEX "actividades_inicio_idx" ON "actividades"("inicio");

-- CreateIndex
CREATE INDEX "actividades_responsableId_idx" ON "actividades"("responsableId");

-- CreateIndex
CREATE UNIQUE INDEX "clientes_osmId_key" ON "clientes"("osmId");

-- CreateIndex
CREATE INDEX "clientes_etapa_idx" ON "clientes"("etapa");

-- AddForeignKey
ALTER TABLE "busquedas_geo" ADD CONSTRAINT "busquedas_geo_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actividades" ADD CONSTRAINT "actividades_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actividades" ADD CONSTRAINT "actividades_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


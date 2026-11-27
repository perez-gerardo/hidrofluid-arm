-- Conexiones de Zoho Mail y GitHub (web), registro de cambios de la página web y foto de los contactos
-- AlterTable
ALTER TABLE "clientes" ADD COLUMN "fotoUrl" TEXT;

-- CreateTable
CREATE TABLE "integraciones" (
    "clave" TEXT NOT NULL,
    "config" JSONB,
    "secretosCifrados" TEXT,
    "estado" "EstadoAgente" NOT NULL DEFAULT 'NO_CONFIGURADO',
    "ultimoError" TEXT,
    "conectadoAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integraciones_pkey" PRIMARY KEY ("clave")
);

-- CreateTable
CREATE TABLE "cambios_web" (
    "id" TEXT NOT NULL,
    "sha" TEXT NOT NULL,
    "mensaje" TEXT NOT NULL,
    "contenido" JSONB NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cambios_web_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cambios_web_createdAt_idx" ON "cambios_web"("createdAt");

-- AddForeignKey
ALTER TABLE "cambios_web" ADD CONSTRAINT "cambios_web_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

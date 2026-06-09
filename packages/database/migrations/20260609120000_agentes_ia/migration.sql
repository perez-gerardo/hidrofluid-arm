-- CreateEnum
CREATE TYPE "TipoProveedorIa" AS ENUM ('GEMINI', 'CLOUDINARY', 'OLLAMA');

-- CreateEnum
CREATE TYPE "EstadoAgente" AS ENUM ('CONECTADO', 'ERROR', 'NO_CONFIGURADO', 'INACTIVO');

-- CreateTable
CREATE TABLE "configuracion_agentes" (
    "id" TEXT NOT NULL,
    "tipo" "TipoProveedorIa" NOT NULL,
    "nombre" TEXT NOT NULL,
    "modelo" TEXT NOT NULL DEFAULT '',
    "apiKeyCifrada" TEXT,
    "apiSecretCifrada" TEXT,
    "cloudName" TEXT,
    "baseUrl" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "tokensEntrada" INTEGER NOT NULL DEFAULT 0,
    "tokensSalida" INTEGER NOT NULL DEFAULT 0,
    "solicitudes" INTEGER NOT NULL DEFAULT 0,
    "estado" "EstadoAgente" NOT NULL DEFAULT 'NO_CONFIGURADO',
    "ultimoError" TEXT,
    "ultimaPruebaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracion_agentes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "configuracion_agentes_tipo_key" ON "configuracion_agentes"("tipo");

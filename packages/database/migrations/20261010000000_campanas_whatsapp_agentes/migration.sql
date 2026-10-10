-- CreateEnum
CREATE TYPE "PlataformaAds" AS ENUM ('META', 'GOOGLE', 'TIKTOK');

-- CreateEnum
CREATE TYPE "DireccionMensaje" AS ENUM ('ENTRANTE', 'SALIENTE');

-- CreateEnum
CREATE TYPE "AutorMensaje" AS ENUM ('CONTACTO', 'HUMANO', 'AGENTE');

-- CreateEnum
CREATE TYPE "TipoAccion" AS ENUM ('RESPONDER_WHATSAPP', 'CREAR_COTIZACION', 'CAMBIAR_ETAPA', 'AGENDAR', 'PAUSAR_ANUNCIO', 'AJUSTAR_PRESUPUESTO');

-- CreateEnum
CREATE TYPE "EstadoAccion" AS ENUM ('PROPUESTA', 'APROBADA', 'EDITADA', 'RECHAZADA', 'EJECUTADA', 'FALLIDA');

-- AlterTable
ALTER TABLE "clientes" ADD COLUMN     "campanaOrigenId" TEXT;

-- AlterTable
ALTER TABLE "configuracion_meta" ADD COLUMN     "adAccountId" TEXT,
ADD COLUMN     "phoneNumberId" TEXT,
ADD COLUMN     "systemUserTokenCifrado" TEXT,
ADD COLUMN     "wabaId" TEXT,
ADD COLUMN     "webhookVerifyToken" TEXT;

-- AlterTable
ALTER TABLE "cotizaciones" ADD COLUMN     "conversionEnviadaAt" TIMESTAMP(3),
ADD COLUMN     "conversionEventId" TEXT;

-- CreateTable
CREATE TABLE "campanas" (
    "id" TEXT NOT NULL,
    "plataforma" "PlataformaAds" NOT NULL DEFAULT 'META',
    "externalId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "objetivo" TEXT,
    "estado" TEXT NOT NULL,
    "presupuestoDiario" DECIMAL(10,2),
    "moneda" TEXT NOT NULL DEFAULT 'PEN',
    "inicio" TIMESTAMP(3),
    "fin" TIMESTAMP(3),
    "sincronizadaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campanas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "metricas_diarias" (
    "id" TEXT NOT NULL,
    "campanaId" TEXT NOT NULL,
    "nivel" TEXT NOT NULL DEFAULT 'CAMPANA',
    "entidadId" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "gasto" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "impresiones" INTEGER NOT NULL DEFAULT 0,
    "alcance" INTEGER NOT NULL DEFAULT 0,
    "clics" INTEGER NOT NULL DEFAULT 0,
    "leads" INTEGER NOT NULL DEFAULT 0,
    "conversaciones" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "metricas_diarias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversaciones" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "ventanaHasta" TIMESTAMP(3),
    "ultimoMensajeAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "noLeidos" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mensajes" (
    "id" TEXT NOT NULL,
    "conversacionId" TEXT NOT NULL,
    "direccion" "DireccionMensaje" NOT NULL,
    "autor" "AutorMensaje" NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'text',
    "contenido" TEXT NOT NULL,
    "waMessageId" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'sent',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensajes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "acciones_agente" (
    "id" TEXT NOT NULL,
    "tipo" "TipoAccion" NOT NULL,
    "clienteId" TEXT,
    "payload" JSONB NOT NULL,
    "razonamiento" TEXT NOT NULL,
    "confianza" INTEGER NOT NULL,
    "estado" "EstadoAccion" NOT NULL DEFAULT 'PROPUESTA',
    "modelo" TEXT,
    "revisadoPorId" TEXT,
    "revisadoAt" TIMESTAMP(3),
    "ejecutadoAt" TIMESTAMP(3),
    "error" TEXT,
    "tokensEntrada" INTEGER NOT NULL DEFAULT 0,
    "tokensSalida" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "acciones_agente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "campanas_plataforma_externalId_key" ON "campanas"("plataforma", "externalId");

-- CreateIndex
CREATE INDEX "metricas_diarias_campanaId_fecha_idx" ON "metricas_diarias"("campanaId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "metricas_diarias_entidadId_fecha_key" ON "metricas_diarias"("entidadId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "conversaciones_clienteId_key" ON "conversaciones"("clienteId");

-- CreateIndex
CREATE INDEX "conversaciones_ultimoMensajeAt_idx" ON "conversaciones"("ultimoMensajeAt");

-- CreateIndex
CREATE UNIQUE INDEX "mensajes_waMessageId_key" ON "mensajes"("waMessageId");

-- CreateIndex
CREATE INDEX "mensajes_conversacionId_createdAt_idx" ON "mensajes"("conversacionId", "createdAt");

-- CreateIndex
CREATE INDEX "acciones_agente_estado_idx" ON "acciones_agente"("estado");

-- CreateIndex
CREATE INDEX "acciones_agente_clienteId_idx" ON "acciones_agente"("clienteId");

-- CreateIndex
CREATE INDEX "acciones_agente_createdAt_idx" ON "acciones_agente"("createdAt");

-- CreateIndex
CREATE INDEX "clientes_campanaOrigenId_idx" ON "clientes"("campanaOrigenId");

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_campanaOrigenId_fkey" FOREIGN KEY ("campanaOrigenId") REFERENCES "campanas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metricas_diarias" ADD CONSTRAINT "metricas_diarias_campanaId_fkey" FOREIGN KEY ("campanaId") REFERENCES "campanas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversaciones" ADD CONSTRAINT "conversaciones_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensajes" ADD CONSTRAINT "mensajes_conversacionId_fkey" FOREIGN KEY ("conversacionId") REFERENCES "conversaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acciones_agente" ADD CONSTRAINT "acciones_agente_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acciones_agente" ADD CONSTRAINT "acciones_agente_revisadoPorId_fkey" FOREIGN KEY ("revisadoPorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

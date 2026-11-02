-- Consumo de Claude (uso_ia) e historial del asistente del sistema
-- CreateTable
CREATE TABLE "uso_ia" (
    "id" TEXT NOT NULL,
    "origen" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "tokensEntrada" INTEGER NOT NULL,
    "tokensSalida" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "uso_ia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversaciones_asistente" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversaciones_asistente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mensajes_asistente" (
    "id" TEXT NOT NULL,
    "conversacionId" TEXT NOT NULL,
    "rol" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "tokensEntrada" INTEGER,
    "tokensSalida" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensajes_asistente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "uso_ia_createdAt_idx" ON "uso_ia"("createdAt");

-- CreateIndex
CREATE INDEX "uso_ia_origen_idx" ON "uso_ia"("origen");

-- CreateIndex
CREATE INDEX "conversaciones_asistente_usuarioId_updatedAt_idx" ON "conversaciones_asistente"("usuarioId", "updatedAt");

-- CreateIndex
CREATE INDEX "mensajes_asistente_conversacionId_createdAt_idx" ON "mensajes_asistente"("conversacionId", "createdAt");

-- AddForeignKey
ALTER TABLE "conversaciones_asistente" ADD CONSTRAINT "conversaciones_asistente_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensajes_asistente" ADD CONSTRAINT "mensajes_asistente_conversacionId_fkey" FOREIGN KEY ("conversacionId") REFERENCES "conversaciones_asistente"("id") ON DELETE CASCADE ON UPDATE CASCADE;


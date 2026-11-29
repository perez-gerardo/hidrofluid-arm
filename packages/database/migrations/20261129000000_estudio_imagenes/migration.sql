-- Estudio de imágenes: imágenes generadas con IA y recargas de saldo del proveedor
-- CreateTable
CREATE TABLE "imagenes_generadas" (
    "id" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "plantilla" TEXT,
    "idea" TEXT,
    "modelo" TEXT NOT NULL,
    "formato" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'en_cola',
    "requestId" TEXT,
    "urlProveedor" TEXT,
    "expiraAt" TIMESTAMP(3),
    "datos" BYTEA,
    "mime" TEXT,
    "costoUsd" DECIMAL(8,4),
    "error" TEXT,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "imagenes_generadas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recargas_credito" (
    "id" TEXT NOT NULL,
    "proveedor" TEXT NOT NULL DEFAULT 'higgsfield',
    "montoUsd" DECIMAL(8,2) NOT NULL,
    "nota" TEXT,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recargas_credito_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "imagenes_generadas_requestId_key" ON "imagenes_generadas"("requestId");

-- CreateIndex
CREATE INDEX "imagenes_generadas_createdAt_idx" ON "imagenes_generadas"("createdAt");

-- CreateIndex
CREATE INDEX "recargas_credito_createdAt_idx" ON "recargas_credito"("createdAt");

-- AddForeignKey
ALTER TABLE "imagenes_generadas" ADD CONSTRAINT "imagenes_generadas_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recargas_credito" ADD CONSTRAINT "recargas_credito_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

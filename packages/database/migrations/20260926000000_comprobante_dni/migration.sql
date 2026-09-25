-- CreateEnum
CREATE TYPE "TipoComprobante" AS ENUM ('FACTURA', 'BOLETA');

-- AlterTable
ALTER TABLE "clientes" ADD COLUMN     "dni" TEXT;

-- AlterTable
ALTER TABLE "cotizaciones" ADD COLUMN     "tipo_comprobante" "TipoComprobante" NOT NULL DEFAULT 'FACTURA';

-- CreateIndex
CREATE UNIQUE INDEX "clientes_dni_key" ON "clientes"("dni");


-- Cotizaciones ya existentes de clientes sin RUC se emitieron como boleta
UPDATE "cotizaciones" SET "tipo_comprobante" = 'BOLETA' WHERE "clienteId" IN (SELECT "id" FROM "clientes" WHERE "ruc" IS NULL);

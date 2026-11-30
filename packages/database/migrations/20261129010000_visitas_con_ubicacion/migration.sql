-- Visitas técnicas con ubicación (para verlas en el mapa de trabajos)
-- AlterTable
ALTER TABLE "actividades" ADD COLUMN "direccion" TEXT,
ADD COLUMN "lat" DECIMAL(9,6),
ADD COLUMN "lng" DECIMAL(9,6);

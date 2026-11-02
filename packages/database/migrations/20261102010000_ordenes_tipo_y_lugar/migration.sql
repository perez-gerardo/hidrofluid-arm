-- Tipo de trabajo y lugar del servicio en las órdenes de trabajo (mapa de obras)
CREATE TYPE "TipoTrabajo" AS ENUM ('SERVICIO', 'FABRICACION');

ALTER TABLE "ordenes_trabajo"
  ADD COLUMN "tipoTrabajo" "TipoTrabajo" NOT NULL DEFAULT 'SERVICIO',
  ADD COLUMN "direccionServicio" TEXT,
  ADD COLUMN "lat" DECIMAL(9,6),
  ADD COLUMN "lng" DECIMAL(9,6);

-- Las órdenes existentes que describen una fabricación se marcan como tal
UPDATE "ordenes_trabajo" SET "tipoTrabajo" = 'FABRICACION' WHERE "problemaReportado" ILIKE '%fabrica%';

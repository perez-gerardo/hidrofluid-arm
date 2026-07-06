-- Drift sin documentar: contenido_marketing.plataforma paso de un solo valor
-- a un arreglo (multi-seleccion FB/IG/Threads) sin migracion que lo registrara.
BEGIN;
CREATE TYPE "Plataforma_new" AS ENUM ('FACEBOOK', 'INSTAGRAM', 'THREADS');
ALTER TABLE "contenido_marketing" ALTER COLUMN "plataforma" TYPE "Plataforma_new"[] USING ("plataforma"::text::"Plataforma_new"[]);
ALTER TYPE "Plataforma" RENAME TO "Plataforma_old";
ALTER TYPE "Plataforma_new" RENAME TO "Plataforma";
DROP TYPE "Plataforma_old";
COMMIT;

ALTER TABLE "contenido_marketing" ALTER COLUMN "plataforma" SET DATA TYPE "Plataforma"[];

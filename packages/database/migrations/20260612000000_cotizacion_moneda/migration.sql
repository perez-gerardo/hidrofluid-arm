-- Drift sin documentar: el campo moneda (PEN/USD) ya existia en la DB de desarrollo
-- (agregado fuera de banda) pero nunca quedo registrado en una migracion.
ALTER TABLE "cotizaciones" ADD COLUMN     "moneda" TEXT NOT NULL DEFAULT 'PEN';

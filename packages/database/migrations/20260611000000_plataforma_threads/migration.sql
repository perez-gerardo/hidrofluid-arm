-- Alinea el historial de migraciones con el estado real de la DB de desarrollo:
-- el valor THREADS ya fue agregado fuera de banda (sin migración) y AMBOS quedó sin uso.
ALTER TYPE "Plataforma" ADD VALUE 'THREADS';

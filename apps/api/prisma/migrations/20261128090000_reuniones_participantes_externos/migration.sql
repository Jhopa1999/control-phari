-- Participantes externos de una reunión: nombres de personas que no existen en GIBO.
ALTER TABLE "meetings" ADD COLUMN "external_participants" TEXT[] DEFAULT ARRAY[]::TEXT[];

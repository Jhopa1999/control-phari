-- Correo del acta rediseñado con el PDF adjunto (solo datos, aditiva e idempotente).
-- FOOTER: texto del pie del correo; {archivo} se sustituye por el nombre del PDF adjunto.
-- No se toca INTRO: si Maestras ya tiene un texto guardado, ese texto manda.
-- seed.ts no corre en producción, por eso el parámetro nuevo va aquí.
INSERT INTO "catalog_items" ("id", "catalog", "code", "label", "description", "active", "sort_order", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'MEETING_MAIL_PARAM', 'FOOTER', 'Acta completa adjunta en PDF: {archivo}', 'Primera línea del pie del correo del acta. {archivo} se sustituye por el nombre del PDF adjunto.', true, 4, now(), now())
ON CONFLICT ("catalog", "code") DO NOTHING;

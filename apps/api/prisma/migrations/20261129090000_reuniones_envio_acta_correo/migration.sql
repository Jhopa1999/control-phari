-- Envío del acta por correo (aditiva e idempotente).
-- Último envío del acta: fecha y cantidad de personas a las que llegó.
ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "minutes_sent_at" TIMESTAMP(3);
ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "minutes_sent_count" INTEGER;

-- MEETING_MAIL_PARAM: asunto, introducción y tope de destinatarios del correo del acta,
-- gestionables desde Maestras (el valor va en "label"). Si faltan, el código usa
-- los mismos valores por defecto. seed.ts no corre en producción, por eso van aquí.
INSERT INTO "catalog_items" ("id", "catalog", "code", "label", "description", "active", "sort_order", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'MEETING_MAIL_PARAM', 'SUBJECT_TEMPLATE', 'Acta: {título} ({fecha})', 'Asunto del correo del acta. Admite {título}, {fecha} y {proceso}.', true, 1, now(), now()),
  (gen_random_uuid(), 'MEETING_MAIL_PARAM', 'INTRO', 'Te compartimos el acta de la reunión.', 'Texto con el que empieza el correo del acta.', true, 2, now(), now()),
  (gen_random_uuid(), 'MEETING_MAIL_PARAM', 'MAX_RECIPIENTS', '50', 'Máximo de destinatarios por envío del acta (1 a 200).', true, 3, now(), now())
ON CONFLICT ("catalog", "code") DO NOTHING;

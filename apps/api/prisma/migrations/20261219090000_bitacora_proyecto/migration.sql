-- Bitácora del proyecto (BL-095, fases 1 y 2): notas con trazabilidad, versiones,
-- citas, menciones y periodos de restricción. Migración ADITIVA: no modifica ni
-- borra ninguna tabla ni columna existente.
--
-- Decisiones de integridad:
--   * Sin borrado en cascada desde "users" ni "requests" (RESTRICT).
--   * "task_id" (y "ref_task_id") NO llevan clave foránea: las tareas se borran de
--     verdad (borrar una tarea, reemplazar el plan por Excel) y la nota debe
--     sobrevivir. "task_code" conserva el ID visible para mostrar «tarea eliminada».
--   * Un objeto tiene a lo sumo UN periodo de restricción abierto (índices únicos
--     parciales al final).
-- CreateTable
CREATE TABLE "project_notes" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "task_id" UUID,
    "task_code" TEXT,
    "type" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "author_user_id" UUID NOT NULL,
    "parent_id" UUID,
    "restriction_period_id" UUID,
    "edited_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "deleted_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_note_revisions" (
    "id" UUID NOT NULL,
    "note_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "edited_by_user_id" UUID NOT NULL,
    "edited_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_note_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_note_refs" (
    "id" UUID NOT NULL,
    "note_id" UUID NOT NULL,
    "ref_request_id" UUID,
    "ref_task_id" UUID,
    "ref_task_code" TEXT,

    CONSTRAINT "project_note_refs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_note_mentions" (
    "note_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "project_note_mentions_pkey" PRIMARY KEY ("note_id","user_id")
);

-- CreateTable
CREATE TABLE "restriction_periods" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "task_id" UUID,
    "task_code" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL,
    "started_by_user_id" UUID,
    "reason" TEXT NOT NULL,
    "ended_at" TIMESTAMP(3),
    "ended_by_user_id" UUID,
    "closing_note" TEXT,
    "closed_by" TEXT,
    "origin" TEXT NOT NULL DEFAULT 'SISTEMA',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restriction_periods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_notes_request_id_created_at_idx" ON "project_notes"("request_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "project_notes_task_id_created_at_idx" ON "project_notes"("task_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "project_notes_restriction_period_id_idx" ON "project_notes"("restriction_period_id");

-- CreateIndex
CREATE INDEX "project_notes_parent_id_idx" ON "project_notes"("parent_id");

-- CreateIndex
CREATE INDEX "project_notes_author_user_id_created_at_idx" ON "project_notes"("author_user_id", "created_at");

-- CreateIndex
CREATE INDEX "project_note_revisions_note_id_edited_at_idx" ON "project_note_revisions"("note_id", "edited_at");

-- CreateIndex
CREATE INDEX "project_note_refs_ref_task_id_idx" ON "project_note_refs"("ref_task_id");

-- CreateIndex
CREATE INDEX "project_note_refs_ref_request_id_idx" ON "project_note_refs"("ref_request_id");

-- CreateIndex
CREATE UNIQUE INDEX "project_note_refs_note_id_ref_request_id_key" ON "project_note_refs"("note_id", "ref_request_id");

-- CreateIndex
CREATE UNIQUE INDEX "project_note_refs_note_id_ref_task_id_key" ON "project_note_refs"("note_id", "ref_task_id");

-- CreateIndex
CREATE INDEX "project_note_mentions_user_id_idx" ON "project_note_mentions"("user_id");

-- CreateIndex
CREATE INDEX "restriction_periods_request_id_idx" ON "restriction_periods"("request_id");

-- CreateIndex
CREATE INDEX "restriction_periods_task_id_idx" ON "restriction_periods"("task_id");

-- CreateIndex
CREATE INDEX "restriction_periods_ended_at_idx" ON "restriction_periods"("ended_at");

-- AddForeignKey
ALTER TABLE "project_notes" ADD CONSTRAINT "project_notes_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_notes" ADD CONSTRAINT "project_notes_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_notes" ADD CONSTRAINT "project_notes_deleted_by_user_id_fkey" FOREIGN KEY ("deleted_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_notes" ADD CONSTRAINT "project_notes_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "project_notes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_notes" ADD CONSTRAINT "project_notes_restriction_period_id_fkey" FOREIGN KEY ("restriction_period_id") REFERENCES "restriction_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_note_revisions" ADD CONSTRAINT "project_note_revisions_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "project_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_note_revisions" ADD CONSTRAINT "project_note_revisions_edited_by_user_id_fkey" FOREIGN KEY ("edited_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_note_refs" ADD CONSTRAINT "project_note_refs_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "project_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_note_refs" ADD CONSTRAINT "project_note_refs_ref_request_id_fkey" FOREIGN KEY ("ref_request_id") REFERENCES "requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_note_mentions" ADD CONSTRAINT "project_note_mentions_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "project_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_note_mentions" ADD CONSTRAINT "project_note_mentions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restriction_periods" ADD CONSTRAINT "restriction_periods_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restriction_periods" ADD CONSTRAINT "restriction_periods_started_by_user_id_fkey" FOREIGN KEY ("started_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restriction_periods" ADD CONSTRAINT "restriction_periods_ended_by_user_id_fkey" FOREIGN KEY ("ended_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de integridad que Prisma no expresa.
ALTER TABLE "project_notes" ADD CONSTRAINT "project_notes_type_check" CHECK ("type" IN ('COMENTARIO', 'DECISION', 'AVANCE', 'RESTRICCION'));
-- El tope efectivo es el parámetro NOTA_MAX_CARACTERES; aquí solo un techo.
ALTER TABLE "project_notes" ADD CONSTRAINT "project_notes_body_check" CHECK (char_length("body") BETWEEN 1 AND 20000);
ALTER TABLE "project_notes" ADD CONSTRAINT "project_notes_task_code_check" CHECK (("task_id" IS NULL) = ("task_code" IS NULL));
ALTER TABLE "project_note_revisions" ADD CONSTRAINT "project_note_revisions_body_check" CHECK (char_length("body") BETWEEN 1 AND 20000);
ALTER TABLE "project_note_refs" ADD CONSTRAINT "project_note_refs_target_check" CHECK ("ref_request_id" IS NOT NULL OR "ref_task_id" IS NOT NULL);
ALTER TABLE "restriction_periods" ADD CONSTRAINT "restriction_periods_closed_by_check" CHECK ("closed_by" IS NULL OR "closed_by" IN ('DESBLOQUEO', 'CAMBIO_ESTADO'));
ALTER TABLE "restriction_periods" ADD CONSTRAINT "restriction_periods_origin_check" CHECK ("origin" IN ('SISTEMA', 'MIGRACION'));
-- Un periodo cerrado tiene fin y motivo de cierre; uno abierto, ninguno de los dos.
ALTER TABLE "restriction_periods" ADD CONSTRAINT "restriction_periods_closed_check" CHECK (("ended_at" IS NULL) = ("closed_by" IS NULL));
ALTER TABLE "restriction_periods" ADD CONSTRAINT "restriction_periods_task_code_check" CHECK (("task_id" IS NULL) = ("task_code" IS NULL));

-- Un solo periodo abierto por objeto: por tarea y, aparte, por solicitud (sin tarea).
CREATE UNIQUE INDEX "restriction_periods_open_task_key" ON "restriction_periods"("task_id") WHERE "ended_at" IS NULL AND "task_id" IS NOT NULL;
CREATE UNIQUE INDEX "restriction_periods_open_request_key" ON "restriction_periods"("request_id") WHERE "ended_at" IS NULL AND "task_id" IS NULL;

-- Parámetros de la bitácora (el valor va en "label"; el código lleva los mismos
-- valores por defecto si faltan). seed.ts no corre en producción, por eso van en
-- la migración. Idempotente: no pisa lo que se haya editado en Maestras.
INSERT INTO "catalog_items" ("id", "catalog", "code", "label", "description", "active", "sort_order", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'PROJECT_NOTE_PARAM', 'EDICION_MINUTOS', '15', 'Minutos durante los cuales el autor puede editar su nota de la bitácora (entre 0 y 1440; 0 no permite editar). Eliminar la propia nota siempre se permite.', true, 1, now(), now()),
  (gen_random_uuid(), 'PROJECT_NOTE_PARAM', 'NOTA_MAX_CARACTERES', '4000', 'Longitud máxima de una nota de la bitácora (entre 1 y 20000).', true, 2, now(), now()),
  (gen_random_uuid(), 'PROJECT_NOTE_PARAM', 'ENVIO_MAX_POR_MINUTO', '20', 'Notas que una persona puede escribir por minuto; al superarlas responde 429 (entre 1 y 600).', true, 3, now(), now()),
  (gen_random_uuid(), 'PROJECT_NOTE_PARAM', 'CIERRE_RESTRICCION_OBLIGATORIO', '0', 'Exige una nota de cierre al desbloquear una tarea o una solicitud: 1 la exige, 0 la deja opcional.', true, 4, now(), now())
ON CONFLICT ("catalog", "code") DO NOTHING;

-- Periodos de restricción para los bloqueos VIGENTES al aplicar la migración
-- (origin = 'MIGRACION'). Los bloqueos pasados y ya cerrados no se reconstruyen.
-- Tareas en BLOQUEADA: el inicio sale del último evento de auditoría que la dejó
-- en BLOQUEADA; si no hay, de su última modificación.
INSERT INTO "restriction_periods" ("id", "request_id", "task_id", "task_code", "started_at", "started_by_user_id", "reason", "origin")
SELECT
  gen_random_uuid(),
  p."request_id",
  t."id",
  t."code",
  COALESCE(ev."created_at", t."updated_at"),
  ev."actor_user_id",
  COALESCE(NULLIF(btrim(t."blocked_reason"), ''), 'Sin motivo registrado.'),
  'MIGRACION'
FROM "tasks" t
JOIN "plan_phases" ph ON ph."id" = t."phase_id"
JOIN "plans" p ON p."id" = ph."plan_id"
LEFT JOIN LATERAL (
  SELECT a."created_at", a."actor_user_id"
  FROM "audit_events" a
  WHERE a."object_type" = 'TASK'
    AND a."object_id" = t."id"::text
    AND a."action" = 'UPDATE'
    AND a."after"->>'status' = 'BLOQUEADA'
    AND COALESCE(a."before"->>'status', '') <> 'BLOQUEADA'
  ORDER BY a."created_at" DESC
  LIMIT 1
) ev ON true
WHERE t."status" = 'BLOQUEADA'
  AND NOT EXISTS (
    SELECT 1 FROM "restriction_periods" rp WHERE rp."task_id" = t."id" AND rp."ended_at" IS NULL
  );

-- Solicitudes bloqueadas sin resolver.
INSERT INTO "restriction_periods" ("id", "request_id", "task_id", "task_code", "started_at", "started_by_user_id", "reason", "origin")
SELECT
  gen_random_uuid(),
  r."id",
  NULL,
  NULL,
  r."blocked_at",
  r."blocked_by_user_id",
  COALESCE(NULLIF(btrim(r."blocked_reason"), ''), 'Sin motivo registrado.'),
  'MIGRACION'
FROM "requests" r
WHERE r."blocked_at" IS NOT NULL
  AND r."blocked_resolved_at" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM "restriction_periods" rp WHERE rp."request_id" = r."id" AND rp."task_id" IS NULL AND rp."ended_at" IS NULL
  );

-- Consulta de verificación (para el ensayo y la base real). Las dos primeras
-- cifras deben ser iguales; la tercera y la cuarta deben ser 0.
--
--   SELECT
--     (SELECT count(*) FROM "tasks" WHERE "status" = 'BLOQUEADA')
--       + (SELECT count(*) FROM "requests" WHERE "blocked_at" IS NOT NULL AND "blocked_resolved_at" IS NULL)
--       AS bloqueos_vigentes,
--     (SELECT count(*) FROM "restriction_periods" WHERE "ended_at" IS NULL) AS periodos_abiertos,
--     (SELECT count(*) FROM (
--        SELECT COALESCE("task_id"::text, 'R:' || "request_id"::text) FROM "restriction_periods"
--        WHERE "ended_at" IS NULL GROUP BY 1 HAVING count(*) > 1) d) AS objetos_con_periodo_duplicado,
--     (SELECT count(*) FROM "restriction_periods" rp
--        WHERE rp."ended_at" IS NULL AND rp."origin" = 'MIGRACION'
--          AND NOT ((rp."task_id" IS NOT NULL AND EXISTS (SELECT 1 FROM "tasks" t WHERE t."id" = rp."task_id" AND t."status" = 'BLOQUEADA'))
--                OR (rp."task_id" IS NULL AND EXISTS (SELECT 1 FROM "requests" r WHERE r."id" = rp."request_id" AND r."blocked_at" IS NOT NULL AND r."blocked_resolved_at" IS NULL)))
--     ) AS periodos_sin_bloqueo_vigente;
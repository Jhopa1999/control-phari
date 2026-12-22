-- Cierre con documentos requeridos (BL-099, entrega A).
-- Migración ADITIVA: añade el correo del solicitante, los requisitos de cierre
-- por proceso, los documentos como archivo o enlace y la regla de cierre por
-- solicitud. No borra ni reescribe datos existentes. El seed no corre en
-- producción, por eso los tres requisitos base y los parámetros se insertan aquí
-- (ON CONFLICT DO NOTHING: no pisa lo que el jefe ya haya editado).

-- 1. Correo del solicitante: nulo en las filas históricas; la API lo exige.
ALTER TABLE "requesters" ADD COLUMN "email" TEXT;

-- 2. Requisitos de documentos de cierre.
CREATE TABLE "closure_document_requirements" (
    "id" UUID NOT NULL,
    "scope" TEXT NOT NULL,
    "process_id" UUID,
    "name" TEXT NOT NULL,
    "name_key" TEXT NOT NULL,
    "instructions" TEXT,
    "guide_file_key" TEXT,
    "guide_file_name" TEXT,
    "guide_content_type" TEXT,
    "guide_size_bytes" INTEGER,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "closure_document_requirements_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "closure_document_requirements_scope_check"
        CHECK (("scope" = 'BASE' AND "process_id" IS NULL) OR ("scope" = 'PROCESO' AND "process_id" IS NOT NULL))
);

CREATE INDEX "closure_document_requirements_scope_active_idx" ON "closure_document_requirements"("scope", "active");
CREATE INDEX "closure_document_requirements_process_id_idx" ON "closure_document_requirements"("process_id");

-- Nombre único por alcance: entre los base, y por proceso entre los de proceso.
CREATE UNIQUE INDEX "closure_requirements_base_name_key"
    ON "closure_document_requirements"("name_key") WHERE "scope" = 'BASE';
CREATE UNIQUE INDEX "closure_requirements_process_name_key"
    ON "closure_document_requirements"("process_id", "name_key") WHERE "scope" = 'PROCESO';

ALTER TABLE "closure_document_requirements"
    ADD CONSTRAINT "closure_document_requirements_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "processes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 3. Exclusiones de un requisito base en un proceso.
CREATE TABLE "closure_requirement_exclusions" (
    "id" UUID NOT NULL,
    "requirement_id" UUID NOT NULL,
    "process_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "closure_requirement_exclusions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "closure_requirement_exclusions_requirement_id_process_id_key"
    ON "closure_requirement_exclusions"("requirement_id", "process_id");
CREATE INDEX "closure_requirement_exclusions_process_id_idx" ON "closure_requirement_exclusions"("process_id");

ALTER TABLE "closure_requirement_exclusions"
    ADD CONSTRAINT "closure_requirement_exclusions_requirement_id_fkey"
    FOREIGN KEY ("requirement_id") REFERENCES "closure_document_requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "closure_requirement_exclusions"
    ADD CONSTRAINT "closure_requirement_exclusions_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "processes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 4. Los tres requisitos base.
INSERT INTO "closure_document_requirements"
    ("id", "scope", "process_id", "name", "name_key", "instructions", "sort_order", "active", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'BASE', NULL, 'Arquitectura', 'arquitectura',
   'Diagrama y descripción de la arquitectura de la solución entregada.', 1, true, now(), now()),
  (gen_random_uuid(), 'BASE', NULL, 'Acta de cierre', 'acta de cierre',
   'Acta que formaliza la entrega y el cierre del proyecto.', 2, true, now(), now()),
  (gen_random_uuid(), 'BASE', NULL, 'Manual técnico', 'manual tecnico',
   'Manual técnico para operar y mantener lo entregado.', 3, true, now(), now())
ON CONFLICT DO NOTHING;

-- 5. Versiones de documento: TEXTO (Markdown), ARCHIVO o ENLACE. `content` deja de
--    ser obligatorio en la práctica: vale '' en ARCHIVO y ENLACE (la columna sigue
--    NOT NULL para no romper lo existente).
ALTER TABLE "document_versions" ALTER COLUMN "content" SET DEFAULT '';
ALTER TABLE "document_versions"
    ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'TEXTO',
    ADD COLUMN "file_key" TEXT,
    ADD COLUMN "file_name" TEXT,
    ADD COLUMN "content_type" TEXT,
    ADD COLUMN "size_bytes" INTEGER,
    ADD COLUMN "link_url" TEXT;
ALTER TABLE "document_versions"
    ADD CONSTRAINT "document_versions_kind_check" CHECK (
        ("kind" = 'TEXTO')
        OR ("kind" = 'ARCHIVO' AND "file_key" IS NOT NULL AND "file_name" IS NOT NULL)
        OR ("kind" = 'ENLACE' AND "link_url" IS NOT NULL)
    );

-- 6. Documento ligado a un requisito, con un solo documento activo por requisito
--    y proyecto (un rechazado o archivado deja crear otro).
ALTER TABLE "documents" ADD COLUMN "requirement_id" UUID;
CREATE INDEX "documents_requirement_id_idx" ON "documents"("requirement_id");
ALTER TABLE "documents"
    ADD CONSTRAINT "documents_requirement_id_fkey"
    FOREIGN KEY ("requirement_id") REFERENCES "closure_document_requirements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "documents_requirement_request_active_key"
    ON "documents"("request_id", "requirement_id")
    WHERE "requirement_id" IS NOT NULL AND "request_id" IS NOT NULL
      AND "status" NOT IN ('RECHAZADO', 'ARCHIVADA');

-- 7. Regla de documentación con la que se solicitó cada cierre. Las filas que ya
--    existen (anteriores al despliegue) conservan la regla anterior; las nuevas
--    nacen con REQUISITOS.
ALTER TABLE "project_closures" ADD COLUMN "documentation_rule" TEXT NOT NULL DEFAULT 'ANTERIOR';
ALTER TABLE "project_closures" ALTER COLUMN "documentation_rule" SET DEFAULT 'REQUISITOS';

-- 8. Parámetros de la entrega A (CIERRE_PARAM; el valor va en la etiqueta).
INSERT INTO "catalog_items" ("id", "catalog", "code", "label", "description", "active", "sort_order", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'CIERRE_PARAM', 'ARCHIVO_MAX_MB', '25', 'Tamaño máximo, en MB, de un archivo de documentación de cierre (1 a 100).', true, 1, now(), now()),
  (gen_random_uuid(), 'CIERRE_PARAM', 'TIPOS_ARCHIVO', 'pdf, doc, docx, xls, xlsx, ppt, pptx, png, jpg, zip, txt, md', 'Extensiones permitidas para los archivos de documentación de cierre, separadas por comas.', true, 2, now(), now())
ON CONFLICT ("catalog", "code") DO NOTHING;

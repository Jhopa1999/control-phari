-- Retiro del proceso FMAA (Coordinación multiproceso, kind COORDINATION).
-- Migración de SOLO DATOS (la única DDL es la tabla de respaldo). No borra
-- solicitudes, bitácoras, reuniones, tareas ni asignaciones: FMAA queda como
-- fila INACTIVA para que las claves foráneas históricas sigan siendo válidas.
--
-- Qué hace, en este orden:
--   1. Crea la tabla de respaldo "asset_fmaa_retiro_respaldo" (se elimina en una
--      migración posterior, no en esta).
--   2. Calcula el nuevo dueño de cada activo cuyo dueño es FMAA:
--        (a) el proceso de visibilidad real y activo de menor sort_order;
--        (b) si no hay, el proceso principal real de la solicitud de origen;
--        (c) si tampoco, el proceso real activo de menor sort_order del área.
--      Si no hay ningún proceso real, el UPDATE falla (NOT NULL) y la migración
--      entera se revierte: no se fuerza nada.
--   3. Guarda en el respaldo lo que va a cambiar (dueños, visibilidades, grants,
--      estado de FMAA).
--   4. Reasigna dueños, quita de las visibilidades al proceso que pasa a ser
--      dueño y borra las visibilidades FMAA.
--   5. Desactiva los grants sobre FMAA solo de usuarios que conservan otro grant
--      activo con EL MISMO rol en un proceso real activo (así no pierden
--      autoridad; el jefe sigue siendo jefe). Los demás grants no se tocan.
--   6. Desactiva FMAA.
--
-- Condicional (no-op si FMAA no existe, como en una BD nueva) e idempotente:
-- una segunda ejecución no encuentra nada que cambiar ni respaldar.

-- 1. Tabla de respaldo (tipo: DUENO | VISIBILIDAD | GRANT | PROCESO).
CREATE TABLE IF NOT EXISTS "asset_fmaa_retiro_respaldo" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tipo" TEXT NOT NULL,
    "asset_id" UUID,
    "process_id" UUID,
    "nuevo_process_id" UUID,
    "grant_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_fmaa_retiro_respaldo_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "asset_fmaa_retiro_respaldo_tipo_check"
        CHECK ("tipo" IN ('DUENO', 'VISIBILIDAD', 'GRANT', 'PROCESO'))
);

-- 2. Destino de cada activo con dueño FMAA.
CREATE TEMP TABLE "_fmaa_destino" AS
SELECT
    a."id" AS "asset_id",
    a."process_id" AS "fmaa_id",
    COALESCE(
        (
            SELECT v."process_id"
            FROM "asset_process_visibilities" v
            JOIN "processes" pv ON pv."id" = v."process_id"
            WHERE v."asset_id" = a."id"
              AND pv."active" = true
              AND pv."kind" <> 'COORDINATION'
            ORDER BY pv."sort_order", pv."code"
            LIMIT 1
        ),
        (
            SELECT r."main_process_id"
            FROM "requests" r
            JOIN "processes" pr ON pr."id" = r."main_process_id"
            WHERE r."id" = a."request_id"
              AND pr."active" = true
              AND pr."kind" <> 'COORDINATION'
        ),
        (
            SELECT pa."id"
            FROM "processes" pa
            WHERE pa."active" = true
              AND pa."kind" <> 'COORDINATION'
              AND pa."area_id" = f."area_id"
            ORDER BY pa."sort_order", pa."code"
            LIMIT 1
        )
    ) AS "nuevo_id"
FROM "assets" a
JOIN "processes" f ON f."id" = a."process_id"
WHERE f."code" = 'FMAA' AND f."kind" = 'COORDINATION';

-- Grants FMAA a desactivar: el usuario conserva otro grant activo con el mismo
-- rol en un proceso real y activo.
CREATE TEMP TABLE "_fmaa_grants" AS
SELECT g."id" AS "grant_id"
FROM "grants" g
JOIN "processes" f ON f."id" = g."process_id"
WHERE f."code" = 'FMAA' AND f."kind" = 'COORDINATION'
  AND g."active" = true
  AND EXISTS (
      SELECT 1
      FROM "grants" g2
      JOIN "processes" p2 ON p2."id" = g2."process_id"
      WHERE g2."user_id" = g."user_id"
        AND g2."role_id" = g."role_id"
        AND g2."active" = true
        AND g2."id" <> g."id"
        AND p2."active" = true
        AND p2."kind" <> 'COORDINATION'
  );

-- 3. Respaldo (antes de tocar nada).
INSERT INTO "asset_fmaa_retiro_respaldo" ("tipo", "asset_id", "process_id", "nuevo_process_id")
SELECT 'DUENO', d."asset_id", d."fmaa_id", d."nuevo_id"
FROM "_fmaa_destino" d;

-- Visibilidad que se quita porque el proceso pasa a ser dueño.
INSERT INTO "asset_fmaa_retiro_respaldo" ("tipo", "asset_id", "process_id")
SELECT 'VISIBILIDAD', v."asset_id", v."process_id"
FROM "asset_process_visibilities" v
JOIN "_fmaa_destino" d ON d."asset_id" = v."asset_id" AND d."nuevo_id" = v."process_id";

-- Visibilidades FMAA de cualquier activo.
INSERT INTO "asset_fmaa_retiro_respaldo" ("tipo", "asset_id", "process_id")
SELECT 'VISIBILIDAD', v."asset_id", v."process_id"
FROM "asset_process_visibilities" v
JOIN "processes" f ON f."id" = v."process_id"
WHERE f."code" = 'FMAA' AND f."kind" = 'COORDINATION';

INSERT INTO "asset_fmaa_retiro_respaldo" ("tipo", "grant_id", "process_id")
SELECT 'GRANT', g."id", g."process_id"
FROM "grants" g
JOIN "_fmaa_grants" fg ON fg."grant_id" = g."id";

INSERT INTO "asset_fmaa_retiro_respaldo" ("tipo", "process_id")
SELECT 'PROCESO', f."id"
FROM "processes" f
WHERE f."code" = 'FMAA' AND f."kind" = 'COORDINATION' AND f."active" = true;

-- 4. Reasignar dueños y limpiar visibilidades.
DELETE FROM "asset_process_visibilities" v
USING "_fmaa_destino" d
WHERE v."asset_id" = d."asset_id" AND v."process_id" = d."nuevo_id";

UPDATE "assets" a
SET "process_id" = d."nuevo_id", "updated_at" = CURRENT_TIMESTAMP
FROM "_fmaa_destino" d
WHERE a."id" = d."asset_id";

DELETE FROM "asset_process_visibilities" v
USING "processes" f
WHERE f."id" = v."process_id" AND f."code" = 'FMAA' AND f."kind" = 'COORDINATION';

-- 5. Grants FMAA de usuarios que conservan autoridad en otro proceso.
UPDATE "grants" g
SET "active" = false, "updated_at" = CURRENT_TIMESTAMP
FROM "_fmaa_grants" fg
WHERE g."id" = fg."grant_id";

-- 6. Desactivar FMAA (la fila se conserva por las claves foráneas históricas).
UPDATE "processes"
SET "active" = false, "updated_at" = CURRENT_TIMESTAMP
WHERE "code" = 'FMAA' AND "kind" = 'COORDINATION' AND "active" = true;

DROP TABLE "_fmaa_destino";
DROP TABLE "_fmaa_grants";

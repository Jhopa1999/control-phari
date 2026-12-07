-- Tokens de acceso personales: Bearer de larga duración que cada persona gestiona
-- desde su perfil. Solo se guarda el hash sha256 del valor.
CREATE TABLE "access_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "last_used_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "revoked_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "access_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "access_tokens_token_hash_key" ON "access_tokens"("token_hash");

CREATE INDEX "access_tokens_user_id_idx" ON "access_tokens"("user_id");

ALTER TABLE "access_tokens" ADD CONSTRAINT "access_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "access_tokens" ADD CONSTRAINT "access_tokens_revoked_by_user_id_fkey" FOREIGN KEY ("revoked_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Parámetro del tope de duración (el número va en "label"; el código lleva 365
-- por defecto si falta). seed.ts no corre en producción, por eso va en migración.
-- Idempotente y aditivo: no pisa lo que se haya editado.
INSERT INTO "catalog_items" ("id", "catalog", "code", "label", "description", "active", "sort_order", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'AUTH_PARAM', 'ACCESS_TOKEN_MAX_DAYS', '365', 'Duración máxima, en días, de un token de acceso personal (entre 30 y 365). Bajarla no afecta a los tokens ya creados.', true, 7, now(), now())
ON CONFLICT ("catalog", "code") DO NOTHING;

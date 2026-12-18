-- Chat de GIBO (BL-091, fase 1): conversaciones, miembros, mensajes y menciones
-- entre personas. Migración aditiva: no toca ninguna tabla existente. Sin
-- borrado en cascada desde "users" (RESTRICT); los miembros y mensajes sí caen
-- con su conversación.
-- CreateTable
CREATE TABLE "chat_conversations" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "visibility" TEXT,
    "name" TEXT,
    "description" TEXT,
    "process_id" UUID,
    "request_id" UUID,
    "announce_only" BOOLEAN NOT NULL DEFAULT false,
    "direct_key" TEXT,
    "created_by_user_id" UUID,
    "archived_at" TIMESTAMP(3),
    "last_message_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chat_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_members" (
    "conversation_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "last_read_message_id" UUID,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMP(3),
    "muted_until" TIMESTAMP(3),

    CONSTRAINT "chat_members_pkey" PRIMARY KEY ("conversation_id","user_id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "author_user_id" UUID,
    "kind" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "parent_id" UUID,
    "edited_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "deleted_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_mentions" (
    "message_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,

    CONSTRAINT "chat_mentions_pkey" PRIMARY KEY ("message_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "chat_conversations_process_id_key" ON "chat_conversations"("process_id");

-- CreateIndex
CREATE UNIQUE INDEX "chat_conversations_direct_key_key" ON "chat_conversations"("direct_key");

-- CreateIndex
CREATE INDEX "chat_conversations_last_message_at_idx" ON "chat_conversations"("last_message_at");

-- CreateIndex
CREATE INDEX "chat_conversations_type_visibility_idx" ON "chat_conversations"("type", "visibility");

-- CreateIndex
CREATE INDEX "chat_members_user_id_left_at_idx" ON "chat_members"("user_id", "left_at");

-- CreateIndex
CREATE INDEX "chat_messages_conversation_id_created_at_id_idx" ON "chat_messages"("conversation_id", "created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "chat_messages_author_user_id_created_at_idx" ON "chat_messages"("author_user_id", "created_at");

-- CreateIndex
CREATE INDEX "chat_mentions_user_id_idx" ON "chat_mentions"("user_id");

-- AddForeignKey
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_process_id_fkey" FOREIGN KEY ("process_id") REFERENCES "processes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_members" ADD CONSTRAINT "chat_members_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_members" ADD CONSTRAINT "chat_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_deleted_by_user_id_fkey" FOREIGN KEY ("deleted_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_mentions" ADD CONSTRAINT "chat_mentions_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_mentions" ADD CONSTRAINT "chat_mentions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas de integridad que Prisma no expresa.
-- Tipo y visibilidad coherentes: solo los canales llevan visibilidad.
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_type_check" CHECK ("type" IN ('DIRECTO', 'GRUPO', 'CANAL'));
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_visibility_check" CHECK (
  ("type" = 'CANAL' AND "visibility" IN ('PUBLICO', 'PRIVADO'))
  OR ("type" <> 'CANAL' AND "visibility" IS NULL)
);
-- El directo lleva su clave de pareja; los demás no. El canal de proceso es siempre un canal.
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_direct_key_check" CHECK (("type" = 'DIRECTO') = ("direct_key" IS NOT NULL));
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_process_check" CHECK ("process_id" IS NULL OR "type" = 'CANAL');
-- El canal exige nombre de 2 a 60 caracteres; los grupos admiten nombre opcional de hasta 60.
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_name_check" CHECK (
  ("type" = 'CANAL' AND char_length("name") BETWEEN 2 AND 60)
  OR ("type" = 'GRUPO' AND ("name" IS NULL OR char_length("name") BETWEEN 1 AND 60))
  OR ("type" = 'DIRECTO' AND "name" IS NULL)
);
ALTER TABLE "chat_members" ADD CONSTRAINT "chat_members_role_check" CHECK ("role" IN ('DUENO', 'MIEMBRO'));
-- Mensaje de persona con autor; mensaje del sistema sin autor. El tope de
-- longitud efectivo es el parámetro MENSAJE_MAX_CARACTERES; aquí solo un techo.
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_kind_check" CHECK (
  ("kind" = 'USUARIO' AND "author_user_id" IS NOT NULL)
  OR ("kind" = 'SISTEMA' AND "author_user_id" IS NULL)
);
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_body_check" CHECK (char_length("body") BETWEEN 1 AND 20000);
ALTER TABLE "chat_mentions" ADD CONSTRAINT "chat_mentions_kind_check" CHECK ("kind" IN ('PERSONA', 'CANAL', 'AQUI'));

-- Parámetros del chat (el valor va en "label"; el código lleva los mismos
-- valores por defecto si faltan). seed.ts no corre en producción, por eso van
-- en la migración. Idempotente: no pisa lo que se haya editado.
INSERT INTO "catalog_items" ("id", "catalog", "code", "label", "description", "active", "sort_order", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'CHAT_PARAM', 'CANALES_PROCESO', '1', 'Canales automáticos por proceso: 1 los mantiene sincronizados con los permisos; 0 deja de sincronizarlos y archiva los existentes en solo lectura.', true, 1, now(), now()),
  (gen_random_uuid(), 'CHAT_PARAM', 'EDICION_MINUTOS', '15', 'Minutos durante los cuales el autor puede editar su mensaje (entre 0 y 1440; 0 no permite editar). Eliminar el propio mensaje siempre se permite.', true, 2, now(), now()),
  (gen_random_uuid(), 'CHAT_PARAM', 'MENSAJE_MAX_CARACTERES', '4000', 'Longitud máxima de un mensaje del chat (entre 1 y 20000).', true, 3, now(), now()),
  (gen_random_uuid(), 'CHAT_PARAM', 'GRUPO_MAX_MIEMBROS', '20', 'Máximo de miembros de un grupo del chat (entre 3 y 200).', true, 4, now(), now()),
  (gen_random_uuid(), 'CHAT_PARAM', 'ENVIO_MAX_POR_MINUTO', '30', 'Mensajes que una persona puede enviar por minuto; al superarlos responde 429 (entre 1 y 600).', true, 5, now(), now()),
  (gen_random_uuid(), 'CHAT_PARAM', 'MENCION_CANAL_MAX', '50', 'Tamaño máximo de una conversación donde cualquier miembro puede usar @canal; en las más grandes solo el dueño, el jefe de área y el líder de proceso (entre 1 y 1000).', true, 6, now(), now()),
  (gen_random_uuid(), 'CHAT_PARAM', 'RETENCION_DIAS', '0', 'Días que se conservan los mensajes del chat (0 = indefinida). La purga automática se implementa cuando se defina un valor.', true, 7, now(), now())
ON CONFLICT ("catalog", "code") DO NOTHING;

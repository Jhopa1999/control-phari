-- Capacidad semanal (BL-087, fase 1): horario de trabajo por persona con
-- vigencia (user_id NULL = plantilla por defecto), días de cada versión y
-- excepciones de calendario (user_id NULL = festivo o medio día global).
-- Migración aditiva: no toca la disponibilidad ni las asignaciones mensuales.
-- CreateTable
CREATE TABLE "work_schedules" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "effective_from" DATE NOT NULL,
    "use_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by_user_id" UUID,

    CONSTRAINT "work_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_schedule_days" (
    "id" UUID NOT NULL,
    "schedule_id" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "break_minutes" INTEGER NOT NULL,

    CONSTRAINT "work_schedule_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capacity_exceptions" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "date_from" DATE NOT NULL,
    "date_to" DATE NOT NULL,
    "work_percent" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by_user_id" UUID,

    CONSTRAINT "capacity_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "work_schedules_user_id_idx" ON "work_schedules"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "work_schedules_user_id_effective_from_key" ON "work_schedules"("user_id", "effective_from");

-- CreateIndex
CREATE UNIQUE INDEX "work_schedule_days_schedule_id_weekday_key" ON "work_schedule_days"("schedule_id", "weekday");

-- CreateIndex
CREATE INDEX "capacity_exceptions_date_from_date_to_idx" ON "capacity_exceptions"("date_from", "date_to");

-- AddForeignKey
ALTER TABLE "work_schedules" ADD CONSTRAINT "work_schedules_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_schedule_days" ADD CONSTRAINT "work_schedule_days_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "work_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capacity_exceptions" ADD CONSTRAINT "capacity_exceptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reglas de integridad que Prisma no expresa.
ALTER TABLE "work_schedule_days" ADD CONSTRAINT "work_schedule_days_weekday_check" CHECK ("weekday" BETWEEN 1 AND 7);
ALTER TABLE "work_schedule_days" ADD CONSTRAINT "work_schedule_days_start_minute_check" CHECK ("start_minute" BETWEEN 0 AND 1439);
ALTER TABLE "work_schedule_days" ADD CONSTRAINT "work_schedule_days_end_minute_check" CHECK ("end_minute" BETWEEN 1 AND 1440 AND "end_minute" > "start_minute");
ALTER TABLE "work_schedule_days" ADD CONSTRAINT "work_schedule_days_break_minutes_check" CHECK ("break_minutes" >= 0 AND "break_minutes" < "end_minute" - "start_minute");
ALTER TABLE "capacity_exceptions" ADD CONSTRAINT "capacity_exceptions_work_percent_check" CHECK ("work_percent" BETWEEN 0 AND 100);
ALTER TABLE "capacity_exceptions" ADD CONSTRAINT "capacity_exceptions_dates_check" CHECK ("date_to" >= "date_from");
ALTER TABLE "capacity_exceptions" ADD CONSTRAINT "capacity_exceptions_reason_check" CHECK (char_length("reason") BETWEEN 1 AND 120);

-- Parámetros de la capacidad semanal (el número va en "label"; el código lleva
-- los mismos valores por defecto si faltan). seed.ts no corre en producción,
-- por eso van en la migración. Idempotente: no pisa lo que se haya editado.
INSERT INTO "catalog_items" ("id", "catalog", "code", "label", "description", "active", "sort_order", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'CAPACITY_PARAM', 'FACTOR_DEDICACION', '100', 'Porcentaje de la jornada que se puede planificar (entre 1 y 100). Reuniones y soporte consumen el resto.', true, 1, now(), now()),
  (gen_random_uuid(), 'CAPACITY_PARAM', 'UMBRAL_HOLGURA', '70', 'Utilización semanal (%) hasta la cual la persona está con holgura (entre 0 y 100, menor que el umbral de límite).', true, 2, now(), now()),
  (gen_random_uuid(), 'CAPACITY_PARAM', 'UMBRAL_LIMITE', '90', 'Utilización semanal (%) desde la cual la persona está en el límite, hasta 100 (entre 0 y 100).', true, 3, now(), now()),
  (gen_random_uuid(), 'CAPACITY_PARAM', 'SEMANAS_VISTA', '6', 'Semanas que muestra la matriz de capacidad semanal (entre 1 y 26).', true, 4, now(), now())
ON CONFLICT ("catalog", "code") DO NOTHING;
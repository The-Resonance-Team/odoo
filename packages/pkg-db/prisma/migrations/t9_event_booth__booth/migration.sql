-- Slice S8, addon `event_booth`: booth.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "EventBooth" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "contact_email" TEXT,
    "contact_name" TEXT,
    "contact_phone" TEXT,
    "event_id" BIGINT NOT NULL,
    "event_type_id" BIGINT,
    "partner_id" BIGINT,
    "state" TEXT NOT NULL,
    "booth_category_id" BIGINT NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventBooth_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventBoothCategory" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "description" JSONB,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventBoothCategory_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventTypeBooth" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "booth_category_id" BIGINT NOT NULL,
    "event_type_id" BIGINT NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventTypeBooth_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "EventBooth_event_id_idx" ON "EventBooth"("event_id");


-- CreateIndex
CREATE INDEX "EventBooth_event_type_id_idx" ON "EventBooth"("event_type_id");


-- CreateIndex
CREATE INDEX "EventBooth_partner_id_idx" ON "EventBooth"("partner_id");


-- CreateIndex
CREATE INDEX "EventBooth_booth_category_id_idx" ON "EventBooth"("booth_category_id");


-- CreateIndex
CREATE INDEX "EventTypeBooth_booth_category_id_idx" ON "EventTypeBooth"("booth_category_id");


-- CreateIndex
CREATE INDEX "EventTypeBooth_event_type_id_idx" ON "EventTypeBooth"("event_type_id");


-- AddForeignKey
ALTER TABLE "EventBooth" ADD CONSTRAINT "EventBooth_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBooth" ADD CONSTRAINT "EventBooth_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBooth" ADD CONSTRAINT "EventBooth_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBooth" ADD CONSTRAINT "EventBooth_booth_category_id_fkey" FOREIGN KEY ("booth_category_id") REFERENCES "EventBoothCategory"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeBooth" ADD CONSTRAINT "EventTypeBooth_booth_category_id_fkey" FOREIGN KEY ("booth_category_id") REFERENCES "EventBoothCategory"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeBooth" ADD CONSTRAINT "EventTypeBooth_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "EventBooth" ADD CONSTRAINT "EventBooth_state_check" CHECK ("state" IS NULL OR "state" IN ('available', 'unavailable'));
ALTER TABLE "EventBooth" ADD CONSTRAINT "EventBooth_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventBoothCategory" ADD CONSTRAINT "EventBoothCategory_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "EventBoothCategory" ADD CONSTRAINT "EventBoothCategory_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "EventTypeBooth" ADD CONSTRAINT "EventTypeBooth_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');

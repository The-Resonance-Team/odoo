-- Slice S20, addon `website_event_exhibitor`: sponsors.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "EventEventWebsiteEventExhibitor" (
    "event_event_id" BIGINT NOT NULL,
    "exhibitor_menu" BOOLEAN,

    CONSTRAINT "EventEventWebsiteEventExhibitor_pkey" PRIMARY KEY ("event_event_id")
);


-- CreateTable
CREATE TABLE "EventTypeWebsiteEventExhibitor" (
    "event_type_id" BIGINT NOT NULL,
    "exhibitor_menu" BOOLEAN,

    CONSTRAINT "EventTypeWebsiteEventExhibitor_pkey" PRIMARY KEY ("event_type_id")
);


-- CreateTable
CREATE TABLE "event_sponsor" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "email" TEXT,
    "event_id" BIGINT NOT NULL,
    "exhibitor_type" TEXT,
    "hour_from" DOUBLE PRECISION,
    "hour_to" DOUBLE PRECISION,
    "name" TEXT,
    "partner_id" BIGINT NOT NULL,
    "phone" TEXT,
    "sequence" INTEGER,
    "show_on_ticket" BOOLEAN,
    "sponsor_type_id" BIGINT NOT NULL,
    "subtitle" TEXT,
    "url" TEXT,
    "website_description" JSONB,
    "is_published" BOOLEAN,
    "publish_on" TIMESTAMPTZ(6),
    "published_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_sponsor_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "event_sponsor_type" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "display_ribbon_style" TEXT,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "event_sponsor_type_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "event_sponsor_event_id_idx" ON "event_sponsor"("event_id");


-- CreateIndex
CREATE INDEX "event_sponsor_partner_id_idx" ON "event_sponsor"("partner_id");


-- CreateIndex
CREATE INDEX "event_sponsor_sponsor_type_id_idx" ON "event_sponsor"("sponsor_type_id");


-- CreateIndex
CREATE INDEX "event_sponsor_is_published_idx" ON "event_sponsor"("is_published");


-- AddForeignKey
ALTER TABLE "EventEventWebsiteEventExhibitor" ADD CONSTRAINT "EventEventWebsiteEventExhibitor_event_event_id_fkey" FOREIGN KEY ("event_event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeWebsiteEventExhibitor" ADD CONSTRAINT "EventTypeWebsiteEventExhibitor_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_sponsor" ADD CONSTRAINT "event_sponsor_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_sponsor" ADD CONSTRAINT "event_sponsor_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "event_sponsor" ADD CONSTRAINT "event_sponsor_sponsor_type_id_fkey" FOREIGN KEY ("sponsor_type_id") REFERENCES "event_sponsor_type"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "event_sponsor" ADD CONSTRAINT "event_sponsor_exhibitor_type_check" CHECK ("exhibitor_type" IS NULL OR "exhibitor_type" IN ('sponsor', 'exhibitor', 'online'));
ALTER TABLE "event_sponsor" ADD CONSTRAINT "event_sponsor_website_description_object_check" CHECK ("website_description" IS NULL OR jsonb_typeof("website_description") = 'object');
ALTER TABLE "event_sponsor_type" ADD CONSTRAINT "event_sponsor_type_display_ribbon_style_check" CHECK ("display_ribbon_style" IS NULL OR "display_ribbon_style" IN ('no_ribbon', 'Gold', 'Silver', 'Bronze'));
ALTER TABLE "event_sponsor_type" ADD CONSTRAINT "event_sponsor_type_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');

-- Slice S20, addon `website_event_booth`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "EventEventWebsiteEventBooth" (
    "event_event_id" BIGINT NOT NULL,
    "booth_menu" BOOLEAN,

    CONSTRAINT "EventEventWebsiteEventBooth_pkey" PRIMARY KEY ("event_event_id")
);


-- CreateTable
CREATE TABLE "EventTypeWebsiteEventBooth" (
    "event_type_id" BIGINT NOT NULL,
    "booth_menu" BOOLEAN,

    CONSTRAINT "EventTypeWebsiteEventBooth_pkey" PRIMARY KEY ("event_type_id")
);


-- AddForeignKey
ALTER TABLE "EventEventWebsiteEventBooth" ADD CONSTRAINT "EventEventWebsiteEventBooth_event_event_id_fkey" FOREIGN KEY ("event_event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventTypeWebsiteEventBooth" ADD CONSTRAINT "EventTypeWebsiteEventBooth_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


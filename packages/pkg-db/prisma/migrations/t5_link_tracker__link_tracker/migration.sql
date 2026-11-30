-- Slice S8, addon `link_tracker`: link tracker.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "LinkTracker" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "campaign_id" BIGINT,
    "count" INTEGER,
    "label" TEXT,
    "medium_id" BIGINT,
    "source_id" BIGINT,
    "title" TEXT,
    "url" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LinkTracker_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LinkTrackerClick" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "campaign_id" BIGINT,
    "country_id" BIGINT,
    "ip" TEXT,
    "link_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LinkTrackerClick_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "LinkTrackerCode" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "link_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "LinkTrackerCode_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "LinkTracker_campaign_id_idx" ON "LinkTracker"("campaign_id");


-- CreateIndex
CREATE INDEX "LinkTracker_medium_id_idx" ON "LinkTracker"("medium_id");


-- CreateIndex
CREATE INDEX "LinkTracker_source_id_idx" ON "LinkTracker"("source_id");


-- CreateIndex
CREATE INDEX "LinkTrackerClick_campaign_id_idx" ON "LinkTrackerClick"("campaign_id");


-- CreateIndex
CREATE INDEX "LinkTrackerClick_country_id_idx" ON "LinkTrackerClick"("country_id");


-- CreateIndex
CREATE INDEX "LinkTrackerClick_link_id_idx" ON "LinkTrackerClick"("link_id");


-- CreateIndex
CREATE INDEX "LinkTrackerCode_link_id_idx" ON "LinkTrackerCode"("link_id");


-- CreateIndex
CREATE UNIQUE INDEX "link_tracker_code__code" ON "LinkTrackerCode"("code");


-- AddForeignKey
ALTER TABLE "LinkTracker" ADD CONSTRAINT "LinkTracker_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTracker" ADD CONSTRAINT "LinkTracker_medium_id_fkey" FOREIGN KEY ("medium_id") REFERENCES "UtmMedium"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTracker" ADD CONSTRAINT "LinkTracker_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "UtmSource"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTrackerClick" ADD CONSTRAINT "LinkTrackerClick_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmCampaign"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTrackerClick" ADD CONSTRAINT "LinkTrackerClick_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTrackerClick" ADD CONSTRAINT "LinkTrackerClick_link_id_fkey" FOREIGN KEY ("link_id") REFERENCES "LinkTracker"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "LinkTrackerCode" ADD CONSTRAINT "LinkTrackerCode_link_id_fkey" FOREIGN KEY ("link_id") REFERENCES "LinkTracker"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


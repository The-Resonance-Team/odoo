-- Slice S20, addon `website_event_booth_exhibitor`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "EventBoothWebsiteEventBoothExhibitor" (
    "event_booth_id" BIGINT NOT NULL,
    "sponsor_id" BIGINT,

    CONSTRAINT "EventBoothWebsiteEventBoothExhibitor_pkey" PRIMARY KEY ("event_booth_id")
);


-- CreateTable
CREATE TABLE "EventBoothCategoryWebsiteEventBoothExhibitor" (
    "event_booth_category_id" BIGINT NOT NULL,
    "exhibitor_type" TEXT,
    "sponsor_type_id" BIGINT,
    "use_sponsor" BOOLEAN,

    CONSTRAINT "EventBoothCategoryWebsiteEventBoothExhibitor_pkey" PRIMARY KEY ("event_booth_category_id")
);


-- CreateIndex
CREATE INDEX "EventBoothWebsiteEventBoothExhibitor_sponsor_id_idx" ON "EventBoothWebsiteEventBoothExhibitor"("sponsor_id");


-- CreateIndex
CREATE INDEX "EventBoothCategoryWebsiteEventBoothExhibitor_sponsor_type_i_idx" ON "EventBoothCategoryWebsiteEventBoothExhibitor"("sponsor_type_id");


-- AddForeignKey
ALTER TABLE "EventBoothWebsiteEventBoothExhibitor" ADD CONSTRAINT "EventBoothWebsiteEventBoothExhibitor_event_booth_id_fkey" FOREIGN KEY ("event_booth_id") REFERENCES "EventBooth"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBoothWebsiteEventBoothExhibitor" ADD CONSTRAINT "EventBoothWebsiteEventBoothExhibitor_sponsor_id_fkey" FOREIGN KEY ("sponsor_id") REFERENCES "event_sponsor"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBoothCategoryWebsiteEventBoothExhibitor" ADD CONSTRAINT "EventBoothCategoryWebsiteEventBoothExhibitor_event_booth_c_fkey" FOREIGN KEY ("event_booth_category_id") REFERENCES "EventBoothCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventBoothCategoryWebsiteEventBoothExhibitor" ADD CONSTRAINT "EventBoothCategoryWebsiteEventBoothExhibitor_sponsor_type__fkey" FOREIGN KEY ("sponsor_type_id") REFERENCES "event_sponsor_type"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- Slice S2, addon `portal_rating`: rating sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "RatingRatingPortalRating" (
    "rating_rating_id" BIGINT NOT NULL,
    "publisher_comment" TEXT,
    "publisher_datetime" TIMESTAMPTZ(6),
    "publisher_id" BIGINT,

    CONSTRAINT "RatingRatingPortalRating_pkey" PRIMARY KEY ("rating_rating_id")
);


-- CreateIndex
CREATE INDEX "RatingRatingPortalRating_publisher_id_idx" ON "RatingRatingPortalRating"("publisher_id");


-- AddForeignKey
ALTER TABLE "RatingRatingPortalRating" ADD CONSTRAINT "RatingRatingPortalRating_rating_rating_id_fkey" FOREIGN KEY ("rating_rating_id") REFERENCES "RatingRating"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "RatingRatingPortalRating" ADD CONSTRAINT "RatingRatingPortalRating_publisher_id_fkey" FOREIGN KEY ("publisher_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


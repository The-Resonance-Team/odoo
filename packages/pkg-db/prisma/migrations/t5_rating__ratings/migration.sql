-- Slice S2, addon `rating`: ratings.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "RatingRating" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "access_token" TEXT,
    "consumed" BOOLEAN,
    "feedback" TEXT,
    "is_internal" BOOLEAN,
    "message_id" BIGINT,
    "parent_res_id" BIGINT,
    "parent_res_model" TEXT,
    "parent_res_model_id" BIGINT,
    "parent_res_name" TEXT,
    "partner_id" BIGINT,
    "rated_on" TIMESTAMPTZ(6),
    "rated_partner_id" BIGINT,
    "rating" DOUBLE PRECISION,
    "rating_text" TEXT,
    "res_id" BIGINT NOT NULL,
    "res_model" TEXT,
    "res_model_id" BIGINT,
    "res_name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "RatingRating_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "RatingRating_res_model_res_id_updated_at_idx" ON "RatingRating"("res_model", "res_id", "updated_at") WHERE (consumed IS TRUE);


-- CreateIndex
CREATE INDEX "RatingRating_parent_res_model_parent_res_id_updated_at_idx" ON "RatingRating"("parent_res_model", "parent_res_id", "updated_at") WHERE (consumed IS TRUE);


-- CreateIndex
CREATE INDEX "RatingRating_message_id_idx" ON "RatingRating"("message_id");


-- CreateIndex
CREATE INDEX "RatingRating_parent_res_id_idx" ON "RatingRating"("parent_res_id");


-- CreateIndex
CREATE INDEX "RatingRating_parent_res_model_id_idx" ON "RatingRating"("parent_res_model_id");


-- CreateIndex
CREATE INDEX "RatingRating_partner_id_idx" ON "RatingRating"("partner_id");


-- CreateIndex
CREATE INDEX "RatingRating_rated_partner_id_idx" ON "RatingRating"("rated_partner_id");


-- CreateIndex
CREATE INDEX "RatingRating_res_id_idx" ON "RatingRating"("res_id");


-- CreateIndex
CREATE INDEX "RatingRating_res_model_id_idx" ON "RatingRating"("res_model_id");


-- AddForeignKey
ALTER TABLE "RatingRating" ADD CONSTRAINT "RatingRating_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "RatingRating" ADD CONSTRAINT "RatingRating_parent_res_model_id_fkey" FOREIGN KEY ("parent_res_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "RatingRating" ADD CONSTRAINT "RatingRating_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "RatingRating" ADD CONSTRAINT "RatingRating_rated_partner_id_fkey" FOREIGN KEY ("rated_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "RatingRating" ADD CONSTRAINT "RatingRating_res_model_id_fkey" FOREIGN KEY ("res_model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "RatingRating" ADD CONSTRAINT "rating_rating__rating_range" CHECK (rating >= 0 AND rating <= 5);

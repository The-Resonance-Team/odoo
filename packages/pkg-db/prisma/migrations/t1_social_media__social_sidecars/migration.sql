-- Slice S8, addon `social_media`: social sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "CompanySocialMedia" (
    "company_id" BIGINT NOT NULL,
    "social_discord" TEXT,
    "social_facebook" TEXT,
    "social_github" TEXT,
    "social_instagram" TEXT,
    "social_linkedin" TEXT,
    "social_tiktok" TEXT,
    "social_twitter" TEXT,
    "social_youtube" TEXT,

    CONSTRAINT "CompanySocialMedia_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "CompanySocialMedia" ADD CONSTRAINT "CompanySocialMedia_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


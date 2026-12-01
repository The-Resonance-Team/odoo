-- Slice S19, addon `website_hr_recruitment`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "HrJobWebsiteHrRecruitment" (
    "hr_job_id" BIGINT NOT NULL,
    "job_details" JSONB,
    "website_description" JSONB,
    "website_rating" JSONB,

    CONSTRAINT "HrJobWebsiteHrRecruitment_pkey" PRIMARY KEY ("hr_job_id")
);


-- AddForeignKey
ALTER TABLE "HrJobWebsiteHrRecruitment" ADD CONSTRAINT "HrJobWebsiteHrRecruitment_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "HrJobWebsiteHrRecruitment" ADD CONSTRAINT "HrJobWebsiteHrRecruitment_job_details_object_check" CHECK ("job_details" IS NULL OR jsonb_typeof("job_details") = 'object');
ALTER TABLE "HrJobWebsiteHrRecruitment" ADD CONSTRAINT "HrJobWebsiteHrRecruitment_website_description_object_check" CHECK ("website_description" IS NULL OR jsonb_typeof("website_description") = 'object');
ALTER TABLE "HrJobWebsiteHrRecruitment" ADD CONSTRAINT "HrJobWebsiteHrRecruitment_website_rating_object_check" CHECK ("website_rating" IS NULL OR jsonb_typeof("website_rating") = 'object');

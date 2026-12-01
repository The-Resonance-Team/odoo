-- Slice S20, addon `hr_skills_slides`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "HrResumeLineHrSkillsSlides" (
    "hr_resume_line_id" BIGINT NOT NULL,
    "channel_id" BIGINT,

    CONSTRAINT "HrResumeLineHrSkillsSlides_pkey" PRIMARY KEY ("hr_resume_line_id")
);


-- CreateIndex
CREATE INDEX "HrResumeLineHrSkillsSlides_channel_id_idx" ON "HrResumeLineHrSkillsSlides"("channel_id");


-- AddForeignKey
ALTER TABLE "HrResumeLineHrSkillsSlides" ADD CONSTRAINT "HrResumeLineHrSkillsSlides_hr_resume_line_id_fkey" FOREIGN KEY ("hr_resume_line_id") REFERENCES "HrResumeLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrResumeLineHrSkillsSlides" ADD CONSTRAINT "HrResumeLineHrSkillsSlides_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "slide_channel"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


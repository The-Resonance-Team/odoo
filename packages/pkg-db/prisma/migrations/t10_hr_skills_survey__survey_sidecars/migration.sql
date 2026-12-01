-- Slice S17, addon `hr_skills_survey`: survey sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "SurveySurveyHrSkillsSurvey" (
    "survey_survey_id" BIGINT NOT NULL,
    "certification_validity_months" INTEGER,

    CONSTRAINT "SurveySurveyHrSkillsSurvey_pkey" PRIMARY KEY ("survey_survey_id")
);


-- CreateTable
CREATE TABLE "HrResumeLineHrSkillsSurvey" (
    "hr_resume_line_id" BIGINT NOT NULL,
    "expiration_status" TEXT,
    "survey_id" BIGINT,

    CONSTRAINT "HrResumeLineHrSkillsSurvey_pkey" PRIMARY KEY ("hr_resume_line_id")
);


-- CreateIndex
CREATE INDEX "HrResumeLineHrSkillsSurvey_survey_id_idx" ON "HrResumeLineHrSkillsSurvey"("survey_id");


-- AddForeignKey
ALTER TABLE "SurveySurveyHrSkillsSurvey" ADD CONSTRAINT "SurveySurveyHrSkillsSurvey_survey_survey_id_fkey" FOREIGN KEY ("survey_survey_id") REFERENCES "SurveySurvey"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrResumeLineHrSkillsSurvey" ADD CONSTRAINT "HrResumeLineHrSkillsSurvey_hr_resume_line_id_fkey" FOREIGN KEY ("hr_resume_line_id") REFERENCES "HrResumeLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrResumeLineHrSkillsSurvey" ADD CONSTRAINT "HrResumeLineHrSkillsSurvey_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "SurveySurvey"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "HrResumeLineHrSkillsSurvey" ADD CONSTRAINT "HrResumeLineHrSkillsSurvey_expiration_status_check" CHECK ("expiration_status" IS NULL OR "expiration_status" IN ('expired', 'expiring', 'valid'));

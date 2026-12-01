-- Slice S17, addon `hr_recruitment_survey`: survey sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "HrJobHrRecruitmentSurvey" (
    "hr_job_id" BIGINT NOT NULL,
    "survey_id" BIGINT,

    CONSTRAINT "HrJobHrRecruitmentSurvey_pkey" PRIMARY KEY ("hr_job_id")
);


-- CreateTable
CREATE TABLE "SurveyUserInputHrRecruitmentSurvey" (
    "survey_user_input_id" BIGINT NOT NULL,
    "applicant_id" BIGINT,

    CONSTRAINT "SurveyUserInputHrRecruitmentSurvey_pkey" PRIMARY KEY ("survey_user_input_id")
);


-- CreateIndex
CREATE INDEX "HrJobHrRecruitmentSurvey_survey_id_idx" ON "HrJobHrRecruitmentSurvey"("survey_id");


-- CreateIndex
CREATE INDEX "SurveyUserInputHrRecruitmentSurvey_applicant_id_idx" ON "SurveyUserInputHrRecruitmentSurvey"("applicant_id");


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitmentSurvey" ADD CONSTRAINT "HrJobHrRecruitmentSurvey_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrRecruitmentSurvey" ADD CONSTRAINT "HrJobHrRecruitmentSurvey_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "SurveySurvey"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputHrRecruitmentSurvey" ADD CONSTRAINT "SurveyUserInputHrRecruitmentSurvey_survey_user_input_id_fkey" FOREIGN KEY ("survey_user_input_id") REFERENCES "SurveyUserInput"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputHrRecruitmentSurvey" ADD CONSTRAINT "SurveyUserInputHrRecruitmentSurvey_applicant_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "HrApplicant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


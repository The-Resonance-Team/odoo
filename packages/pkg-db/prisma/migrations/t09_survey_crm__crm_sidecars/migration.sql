-- Slice S8, addon `survey_crm`: crm sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "SurveyQuestionAnswerSurveyCrm" (
    "survey_question_answer_id" BIGINT NOT NULL,
    "generate_lead" BOOLEAN,

    CONSTRAINT "SurveyQuestionAnswerSurveyCrm_pkey" PRIMARY KEY ("survey_question_answer_id")
);


-- CreateTable
CREATE TABLE "SurveySurveySurveyCrm" (
    "survey_survey_id" BIGINT NOT NULL,
    "team_id" BIGINT,
    "generate_lead" BOOLEAN,

    CONSTRAINT "SurveySurveySurveyCrm_pkey" PRIMARY KEY ("survey_survey_id")
);


-- CreateTable
CREATE TABLE "SurveyUserInputSurveyCrm" (
    "survey_user_input_id" BIGINT NOT NULL,
    "lead_id" BIGINT,

    CONSTRAINT "SurveyUserInputSurveyCrm_pkey" PRIMARY KEY ("survey_user_input_id")
);


-- CreateIndex
CREATE INDEX "SurveySurveySurveyCrm_team_id_idx" ON "SurveySurveySurveyCrm"("team_id");


-- CreateIndex
CREATE INDEX "SurveyUserInputSurveyCrm_lead_id_idx" ON "SurveyUserInputSurveyCrm"("lead_id");


-- AddForeignKey
ALTER TABLE "SurveyQuestionAnswerSurveyCrm" ADD CONSTRAINT "SurveyQuestionAnswerSurveyCrm_survey_question_answer_id_fkey" FOREIGN KEY ("survey_question_answer_id") REFERENCES "SurveyQuestionAnswer"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveySurveySurveyCrm" ADD CONSTRAINT "SurveySurveySurveyCrm_survey_survey_id_fkey" FOREIGN KEY ("survey_survey_id") REFERENCES "SurveySurvey"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveySurveySurveyCrm" ADD CONSTRAINT "SurveySurveySurveyCrm_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputSurveyCrm" ADD CONSTRAINT "SurveyUserInputSurveyCrm_survey_user_input_id_fkey" FOREIGN KEY ("survey_user_input_id") REFERENCES "SurveyUserInput"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputSurveyCrm" ADD CONSTRAINT "SurveyUserInputSurveyCrm_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "CrmLead"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


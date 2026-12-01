-- Slice S20, addon `website_slides_survey`: surveys.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S20".

-- CreateTable
CREATE TABLE "SurveyUserInputWebsiteSlidesSurvey" (
    "survey_user_input_id" BIGINT NOT NULL,
    "slide_id" BIGINT,
    "slide_partner_id" BIGINT,

    CONSTRAINT "SurveyUserInputWebsiteSlidesSurvey_pkey" PRIMARY KEY ("survey_user_input_id")
);


-- CreateTable
CREATE TABLE "SlideChannelWebsiteSlidesSurvey" (
    "slide_channel_id" BIGINT NOT NULL,
    "nbr_certification" INTEGER,

    CONSTRAINT "SlideChannelWebsiteSlidesSurvey_pkey" PRIMARY KEY ("slide_channel_id")
);


-- CreateTable
CREATE TABLE "SlideChannelPartnerWebsiteSlidesSurvey" (
    "slide_channel_partner_id" BIGINT NOT NULL,
    "survey_certification_success" BOOLEAN,

    CONSTRAINT "SlideChannelPartnerWebsiteSlidesSurvey_pkey" PRIMARY KEY ("slide_channel_partner_id")
);


-- CreateTable
CREATE TABLE "SlideSlideWebsiteSlidesSurvey" (
    "slide_slide_id" BIGINT NOT NULL,
    "nbr_certification" INTEGER,
    "survey_id" BIGINT,

    CONSTRAINT "SlideSlideWebsiteSlidesSurvey_pkey" PRIMARY KEY ("slide_slide_id")
);


-- CreateTable
CREATE TABLE "SlideSlidePartnerWebsiteSlidesSurvey" (
    "slide_slide_partner_id" BIGINT NOT NULL,
    "survey_scoring_success" BOOLEAN,

    CONSTRAINT "SlideSlidePartnerWebsiteSlidesSurvey_pkey" PRIMARY KEY ("slide_slide_partner_id")
);


-- CreateIndex
CREATE INDEX "SurveyUserInputWebsiteSlidesSurvey_slide_id_idx" ON "SurveyUserInputWebsiteSlidesSurvey"("slide_id");


-- CreateIndex
CREATE INDEX "SurveyUserInputWebsiteSlidesSurvey_slide_partner_id_idx" ON "SurveyUserInputWebsiteSlidesSurvey"("slide_partner_id");


-- CreateIndex
CREATE INDEX "SlideSlideWebsiteSlidesSurvey_survey_id_idx" ON "SlideSlideWebsiteSlidesSurvey"("survey_id");


-- AddForeignKey
ALTER TABLE "SurveyUserInputWebsiteSlidesSurvey" ADD CONSTRAINT "SurveyUserInputWebsiteSlidesSurvey_survey_user_input_id_fkey" FOREIGN KEY ("survey_user_input_id") REFERENCES "SurveyUserInput"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputWebsiteSlidesSurvey" ADD CONSTRAINT "SurveyUserInputWebsiteSlidesSurvey_slide_id_fkey" FOREIGN KEY ("slide_id") REFERENCES "slide_slide"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SurveyUserInputWebsiteSlidesSurvey" ADD CONSTRAINT "SurveyUserInputWebsiteSlidesSurvey_slide_partner_id_fkey" FOREIGN KEY ("slide_partner_id") REFERENCES "slide_slide_partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SlideChannelWebsiteSlidesSurvey" ADD CONSTRAINT "SlideChannelWebsiteSlidesSurvey_slide_channel_id_fkey" FOREIGN KEY ("slide_channel_id") REFERENCES "slide_channel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SlideChannelPartnerWebsiteSlidesSurvey" ADD CONSTRAINT "SlideChannelPartnerWebsiteSlidesSurvey_slide_channel_partn_fkey" FOREIGN KEY ("slide_channel_partner_id") REFERENCES "slide_channel_partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SlideSlideWebsiteSlidesSurvey" ADD CONSTRAINT "SlideSlideWebsiteSlidesSurvey_slide_slide_id_fkey" FOREIGN KEY ("slide_slide_id") REFERENCES "slide_slide"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SlideSlideWebsiteSlidesSurvey" ADD CONSTRAINT "SlideSlideWebsiteSlidesSurvey_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "SurveySurvey"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SlideSlidePartnerWebsiteSlidesSurvey" ADD CONSTRAINT "SlideSlidePartnerWebsiteSlidesSurvey_slide_slide_partner_i_fkey" FOREIGN KEY ("slide_slide_partner_id") REFERENCES "slide_slide_partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

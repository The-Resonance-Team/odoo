-- Slice S1, addon `onboarding`: onboardings, steps, progress and links.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "Onboarding" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB,
    "route_name" TEXT NOT NULL,
    "sequence" INTEGER,
    "text_completed" TEXT,
    "panel_close_action_name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "Onboarding_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "OnboardingStep" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "title" JSONB,
    "description" JSONB,
    "button_text" JSONB NOT NULL,
    "done_text" JSONB,
    "done_icon" TEXT,
    "step_image_filename" TEXT,
    "step_image_alt" JSONB,
    "panel_step_open_action_name" TEXT,
    "sequence" INTEGER,
    "is_per_company" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "OnboardingStep_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "OnboardingStepLink" (
    "onboarding_id" BIGINT NOT NULL,
    "step_id" BIGINT NOT NULL,

    CONSTRAINT "OnboardingStepLink_pkey" PRIMARY KEY ("onboarding_id","step_id")
);


-- CreateTable
CREATE TABLE "OnboardingProgress" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT,
    "onboarding_id" BIGINT NOT NULL,
    "onboarding_state" TEXT,
    "is_onboarding_closed" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "OnboardingProgress_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "OnboardingProgressStep" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "step_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "step_state" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "OnboardingProgressStep_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "OnboardingProgressStepLink" (
    "progress_id" BIGINT NOT NULL,
    "progress_step_id" BIGINT NOT NULL,

    CONSTRAINT "OnboardingProgressStepLink_pkey" PRIMARY KEY ("progress_id","progress_step_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "onboarding_onboarding_route_name_uniq" ON "Onboarding"("route_name");


-- CreateIndex
CREATE INDEX "OnboardingStepLink_step_id_onboarding_id_idx" ON "OnboardingStepLink"("step_id", "onboarding_id");


-- CreateIndex
CREATE INDEX "OnboardingProgress_company_id_idx" ON "OnboardingProgress"("company_id");


-- CreateIndex
CREATE UNIQUE INDEX "onboarding_progress_onboarding_company_uniq" ON "OnboardingProgress"("onboarding_id", "company_id") WHERE (company_id IS NOT NULL);


-- CreateIndex
CREATE UNIQUE INDEX "onboarding_progress_onboarding_nocompany_uniq" ON "OnboardingProgress"("onboarding_id") WHERE (company_id IS NULL);


-- CreateIndex
CREATE INDEX "OnboardingProgressStep_company_id_idx" ON "OnboardingProgressStep"("company_id");


-- CreateIndex
CREATE UNIQUE INDEX "onboarding_progress_step_step_company_uniq" ON "OnboardingProgressStep"("step_id", "company_id") WHERE (company_id IS NOT NULL);


-- CreateIndex
CREATE UNIQUE INDEX "onboarding_progress_step_step_nocompany_uniq" ON "OnboardingProgressStep"("step_id") WHERE (company_id IS NULL);


-- CreateIndex
CREATE INDEX "OnboardingProgressStepLink_progress_step_id_progress_id_idx" ON "OnboardingProgressStepLink"("progress_step_id", "progress_id");


-- AddForeignKey
ALTER TABLE "OnboardingStepLink" ADD CONSTRAINT "OnboardingStepLink_onboarding_id_fkey" FOREIGN KEY ("onboarding_id") REFERENCES "Onboarding"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "OnboardingStepLink" ADD CONSTRAINT "OnboardingStepLink_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "OnboardingStep"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "OnboardingProgress" ADD CONSTRAINT "OnboardingProgress_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "OnboardingProgress" ADD CONSTRAINT "OnboardingProgress_onboarding_id_fkey" FOREIGN KEY ("onboarding_id") REFERENCES "Onboarding"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "OnboardingProgressStep" ADD CONSTRAINT "OnboardingProgressStep_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "OnboardingStep"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "OnboardingProgressStep" ADD CONSTRAINT "OnboardingProgressStep_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "OnboardingProgressStepLink" ADD CONSTRAINT "OnboardingProgressStepLink_progress_id_fkey" FOREIGN KEY ("progress_id") REFERENCES "OnboardingProgress"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "OnboardingProgressStepLink" ADD CONSTRAINT "OnboardingProgressStepLink_progress_step_id_fkey" FOREIGN KEY ("progress_step_id") REFERENCES "OnboardingProgressStep"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "Onboarding" ADD CONSTRAINT "Onboarding_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "OnboardingStep" ADD CONSTRAINT "OnboardingStep_title_object_check" CHECK (title IS NULL OR jsonb_typeof(title) = 'object');
ALTER TABLE "OnboardingStep" ADD CONSTRAINT "OnboardingStep_description_object_check" CHECK (description IS NULL OR jsonb_typeof(description) = 'object');
ALTER TABLE "OnboardingStep" ADD CONSTRAINT "OnboardingStep_button_text_object_check" CHECK (button_text IS NULL OR jsonb_typeof(button_text) = 'object');
ALTER TABLE "OnboardingStep" ADD CONSTRAINT "OnboardingStep_done_text_object_check" CHECK (done_text IS NULL OR jsonb_typeof(done_text) = 'object');
ALTER TABLE "OnboardingStep" ADD CONSTRAINT "OnboardingStep_step_image_alt_object_check" CHECK (step_image_alt IS NULL OR jsonb_typeof(step_image_alt) = 'object');
ALTER TABLE "OnboardingProgress" ADD CONSTRAINT "OnboardingProgress_onboarding_state_check" CHECK (onboarding_state IS NULL OR onboarding_state IN ('not_done', 'just_done', 'done'));
ALTER TABLE "OnboardingProgressStep" ADD CONSTRAINT "OnboardingProgressStep_step_state_check" CHECK (step_state IS NULL OR step_state IN ('not_done', 'just_done', 'done'));

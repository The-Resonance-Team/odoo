-- Slice S17, addon `hr_recruitment_skills`: applicant skills.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S17".

-- CreateTable
CREATE TABLE "hr_applicant_skill" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "applicant_id" BIGINT NOT NULL,
    "skill_id" BIGINT NOT NULL,
    "skill_level_id" BIGINT NOT NULL,
    "skill_type_id" BIGINT NOT NULL,
    "valid_from" DATE,
    "valid_to" DATE,
    "display_warning_message" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "hr_applicant_skill_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "hr_applicant_hr_skill_rel" (
    "hr_applicant_id" BIGINT NOT NULL,
    "hr_skill_id" BIGINT NOT NULL,

    CONSTRAINT "hr_applicant_hr_skill_rel_pkey" PRIMARY KEY ("hr_applicant_id","hr_skill_id")
);


-- CreateTable
CREATE TABLE "HrApplicantHrRecruitmentSkills" (
    "hr_applicant_id" BIGINT NOT NULL,
    "degree_score" INTEGER,
    "matching_score" INTEGER,
    "skills_score" INTEGER,

    CONSTRAINT "HrApplicantHrRecruitmentSkills_pkey" PRIMARY KEY ("hr_applicant_id")
);


-- CreateIndex
CREATE INDEX "hr_applicant_skill_applicant_id_idx" ON "hr_applicant_skill"("applicant_id");


-- CreateIndex
CREATE INDEX "hr_applicant_skill_skill_id_idx" ON "hr_applicant_skill"("skill_id");


-- CreateIndex
CREATE INDEX "hr_applicant_skill_skill_level_id_idx" ON "hr_applicant_skill"("skill_level_id");


-- CreateIndex
CREATE INDEX "hr_applicant_skill_skill_type_id_idx" ON "hr_applicant_skill"("skill_type_id");


-- CreateIndex
CREATE INDEX "hr_applicant_hr_skill_rel_hr_skill_id_hr_applicant_id_idx" ON "hr_applicant_hr_skill_rel"("hr_skill_id", "hr_applicant_id");


-- AddForeignKey
ALTER TABLE "hr_applicant_skill" ADD CONSTRAINT "hr_applicant_skill_applicant_id_fkey" FOREIGN KEY ("applicant_id") REFERENCES "HrApplicant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_applicant_skill" ADD CONSTRAINT "hr_applicant_skill_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "HrSkill"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_applicant_skill" ADD CONSTRAINT "hr_applicant_skill_skill_level_id_fkey" FOREIGN KEY ("skill_level_id") REFERENCES "HrSkillLevel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_applicant_skill" ADD CONSTRAINT "hr_applicant_skill_skill_type_id_fkey" FOREIGN KEY ("skill_type_id") REFERENCES "HrSkillType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_applicant_hr_skill_rel" ADD CONSTRAINT "hr_applicant_hr_skill_rel_hr_applicant_id_fkey" FOREIGN KEY ("hr_applicant_id") REFERENCES "HrApplicant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "hr_applicant_hr_skill_rel" ADD CONSTRAINT "hr_applicant_hr_skill_rel_hr_skill_id_fkey" FOREIGN KEY ("hr_skill_id") REFERENCES "HrSkill"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrApplicantHrRecruitmentSkills" ADD CONSTRAINT "HrApplicantHrRecruitmentSkills_hr_applicant_id_fkey" FOREIGN KEY ("hr_applicant_id") REFERENCES "HrApplicant"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


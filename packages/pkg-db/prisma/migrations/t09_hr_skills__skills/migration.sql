-- Slice S7, addon `hr_skills`: skills.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "HrEmployeeSkill" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "employee_id" BIGINT NOT NULL,
    "skill_id" BIGINT NOT NULL,
    "skill_level_id" BIGINT NOT NULL,
    "skill_type_id" BIGINT NOT NULL,
    "valid_from" DATE,
    "valid_to" DATE,
    "display_warning_message" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrEmployeeSkill_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrJobSkill" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "job_id" BIGINT NOT NULL,
    "skill_id" BIGINT NOT NULL,
    "skill_level_id" BIGINT NOT NULL,
    "skill_type_id" BIGINT NOT NULL,
    "valid_from" DATE,
    "valid_to" DATE,
    "display_warning_message" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrJobSkill_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrResumeLine" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "course_type" TEXT NOT NULL,
    "date_end" DATE,
    "date_start" DATE NOT NULL,
    "description" JSONB,
    "duration" INTEGER,
    "employee_id" BIGINT NOT NULL,
    "external_url" TEXT,
    "line_type_id" BIGINT,
    "name" JSONB NOT NULL,
    "resume_line_properties" JSONB,
    "department_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrResumeLine_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrResumeLineType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "is_course" BOOLEAN,
    "name" JSONB NOT NULL,
    "resume_line_type_properties_definition" JSONB,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrResumeLineType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrSkill" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "skill_type_id" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrSkill_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrSkillLevel" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "default_level" BOOLEAN,
    "level_progress" INTEGER,
    "name" TEXT NOT NULL,
    "skill_type_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrSkillLevel_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrSkillType" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "color" INTEGER,
    "is_certification" BOOLEAN,
    "levels_count" INTEGER,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "HrSkillType_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "HrEmployeeHrSkill" (
    "hr_employee_id" BIGINT NOT NULL,
    "hr_skill_id" BIGINT NOT NULL,

    CONSTRAINT "HrEmployeeHrSkill_pkey" PRIMARY KEY ("hr_employee_id","hr_skill_id")
);


-- CreateTable
CREATE TABLE "HrJobHrSkill" (
    "hr_job_id" BIGINT NOT NULL,
    "hr_skill_id" BIGINT NOT NULL,

    CONSTRAINT "HrJobHrSkill_pkey" PRIMARY KEY ("hr_job_id","hr_skill_id")
);


-- CreateIndex
CREATE INDEX "HrEmployeeSkill_employee_id_idx" ON "HrEmployeeSkill"("employee_id");


-- CreateIndex
CREATE INDEX "HrEmployeeSkill_skill_id_idx" ON "HrEmployeeSkill"("skill_id");


-- CreateIndex
CREATE INDEX "HrEmployeeSkill_skill_level_id_idx" ON "HrEmployeeSkill"("skill_level_id");


-- CreateIndex
CREATE INDEX "HrEmployeeSkill_skill_type_id_idx" ON "HrEmployeeSkill"("skill_type_id");


-- CreateIndex
CREATE INDEX "HrJobSkill_job_id_idx" ON "HrJobSkill"("job_id");


-- CreateIndex
CREATE INDEX "HrJobSkill_skill_id_idx" ON "HrJobSkill"("skill_id");


-- CreateIndex
CREATE INDEX "HrJobSkill_skill_level_id_idx" ON "HrJobSkill"("skill_level_id");


-- CreateIndex
CREATE INDEX "HrJobSkill_skill_type_id_idx" ON "HrJobSkill"("skill_type_id");


-- CreateIndex
CREATE INDEX "HrResumeLine_employee_id_idx" ON "HrResumeLine"("employee_id");


-- CreateIndex
CREATE INDEX "HrResumeLine_line_type_id_idx" ON "HrResumeLine"("line_type_id");


-- CreateIndex
CREATE INDEX "HrResumeLine_department_id_idx" ON "HrResumeLine"("department_id");


-- CreateIndex
CREATE INDEX "HrSkill_skill_type_id_idx" ON "HrSkill"("skill_type_id");


-- CreateIndex
CREATE INDEX "HrSkillLevel_skill_type_id_idx" ON "HrSkillLevel"("skill_type_id");


-- CreateIndex
CREATE INDEX "HrEmployeeHrSkill_hr_skill_id_hr_employee_id_idx" ON "HrEmployeeHrSkill"("hr_skill_id", "hr_employee_id");


-- CreateIndex
CREATE INDEX "HrJobHrSkill_hr_skill_id_hr_job_id_idx" ON "HrJobHrSkill"("hr_skill_id", "hr_job_id");


-- AddForeignKey
ALTER TABLE "HrEmployeeSkill" ADD CONSTRAINT "HrEmployeeSkill_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeSkill" ADD CONSTRAINT "HrEmployeeSkill_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "HrSkill"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeSkill" ADD CONSTRAINT "HrEmployeeSkill_skill_level_id_fkey" FOREIGN KEY ("skill_level_id") REFERENCES "HrSkillLevel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeSkill" ADD CONSTRAINT "HrEmployeeSkill_skill_type_id_fkey" FOREIGN KEY ("skill_type_id") REFERENCES "HrSkillType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobSkill" ADD CONSTRAINT "HrJobSkill_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobSkill" ADD CONSTRAINT "HrJobSkill_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "HrSkill"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobSkill" ADD CONSTRAINT "HrJobSkill_skill_level_id_fkey" FOREIGN KEY ("skill_level_id") REFERENCES "HrSkillLevel"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobSkill" ADD CONSTRAINT "HrJobSkill_skill_type_id_fkey" FOREIGN KEY ("skill_type_id") REFERENCES "HrSkillType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrResumeLine" ADD CONSTRAINT "HrResumeLine_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrResumeLine" ADD CONSTRAINT "HrResumeLine_line_type_id_fkey" FOREIGN KEY ("line_type_id") REFERENCES "HrResumeLineType"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrResumeLine" ADD CONSTRAINT "HrResumeLine_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "HrDepartment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrSkill" ADD CONSTRAINT "HrSkill_skill_type_id_fkey" FOREIGN KEY ("skill_type_id") REFERENCES "HrSkillType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrSkillLevel" ADD CONSTRAINT "HrSkillLevel_skill_type_id_fkey" FOREIGN KEY ("skill_type_id") REFERENCES "HrSkillType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrSkill" ADD CONSTRAINT "HrEmployeeHrSkill_hr_employee_id_fkey" FOREIGN KEY ("hr_employee_id") REFERENCES "HrEmployee"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrEmployeeHrSkill" ADD CONSTRAINT "HrEmployeeHrSkill_hr_skill_id_fkey" FOREIGN KEY ("hr_skill_id") REFERENCES "HrSkill"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrSkill" ADD CONSTRAINT "HrJobHrSkill_hr_job_id_fkey" FOREIGN KEY ("hr_job_id") REFERENCES "HrJob"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "HrJobHrSkill" ADD CONSTRAINT "HrJobHrSkill_hr_skill_id_fkey" FOREIGN KEY ("hr_skill_id") REFERENCES "HrSkill"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "HrResumeLine" ADD CONSTRAINT "HrResumeLine_description_object_check" CHECK ("description" IS NULL OR jsonb_typeof("description") = 'object');
ALTER TABLE "HrResumeLine" ADD CONSTRAINT "HrResumeLine_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrResumeLineType" ADD CONSTRAINT "HrResumeLineType_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrSkill" ADD CONSTRAINT "HrSkill_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrSkillType" ADD CONSTRAINT "HrSkillType_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "HrResumeLine" ADD CONSTRAINT "hr_resume_line__date_check" CHECK (date_start <= date_end OR date_end IS NULL);
ALTER TABLE "HrSkillLevel" ADD CONSTRAINT "hr_skill_level__check_level_progress" CHECK (level_progress BETWEEN 0 AND 100);

-- Slice S7, addon `project_sms`: sms sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S7".

-- CreateTable
CREATE TABLE "ProjectProjectStageProjectSms" (
    "project_project_stage_id" BIGINT NOT NULL,
    "sms_template_id" BIGINT,

    CONSTRAINT "ProjectProjectStageProjectSms_pkey" PRIMARY KEY ("project_project_stage_id")
);


-- CreateTable
CREATE TABLE "ProjectTaskTypeProjectSms" (
    "project_task_type_id" BIGINT NOT NULL,
    "sms_template_id" BIGINT,

    CONSTRAINT "ProjectTaskTypeProjectSms_pkey" PRIMARY KEY ("project_task_type_id")
);


-- CreateIndex
CREATE INDEX "ProjectProjectStageProjectSms_sms_template_id_idx" ON "ProjectProjectStageProjectSms"("sms_template_id");


-- CreateIndex
CREATE INDEX "ProjectTaskTypeProjectSms_sms_template_id_idx" ON "ProjectTaskTypeProjectSms"("sms_template_id");


-- AddForeignKey
ALTER TABLE "ProjectProjectStageProjectSms" ADD CONSTRAINT "ProjectProjectStageProjectSms_project_project_stage_id_fkey" FOREIGN KEY ("project_project_stage_id") REFERENCES "ProjectProjectStage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectProjectStageProjectSms" ADD CONSTRAINT "ProjectProjectStageProjectSms_sms_template_id_fkey" FOREIGN KEY ("sms_template_id") REFERENCES "SmsTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskTypeProjectSms" ADD CONSTRAINT "ProjectTaskTypeProjectSms_project_task_type_id_fkey" FOREIGN KEY ("project_task_type_id") REFERENCES "ProjectTaskType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProjectTaskTypeProjectSms" ADD CONSTRAINT "ProjectTaskTypeProjectSms_sms_template_id_fkey" FOREIGN KEY ("sms_template_id") REFERENCES "SmsTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


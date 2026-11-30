-- Slice S2, addon `base_automation`: automation rules.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "BaseAutomation" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "description" TEXT,
    "filter_domain" TEXT,
    "filter_pre_domain" TEXT,
    "last_run" TIMESTAMPTZ(6),
    "log_webhook_calls" BOOLEAN,
    "model_id" BIGINT NOT NULL,
    "name" JSONB NOT NULL,
    "record_getter" TEXT,
    "trg_date_calendar_id" BIGINT,
    "trg_date_id" BIGINT,
    "trg_date_range" INTEGER,
    "trg_date_range_mode" TEXT,
    "trg_date_range_type" TEXT,
    "trg_field_ref" BIGINT,
    "trg_selection_field_id" BIGINT,
    "trigger" TEXT NOT NULL,
    "webhook_uuid" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "BaseAutomation_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AutomationTriggerField" (
    "base_automation_id" BIGINT NOT NULL,
    "ir_model_fields_id" BIGINT NOT NULL,

    CONSTRAINT "AutomationTriggerField_pkey" PRIMARY KEY ("base_automation_id","ir_model_fields_id")
);


-- CreateTable
CREATE TABLE "AutomationOnchangeField" (
    "base_automation_id" BIGINT NOT NULL,
    "ir_model_fields_id" BIGINT NOT NULL,

    CONSTRAINT "AutomationOnchangeField_pkey" PRIMARY KEY ("base_automation_id","ir_model_fields_id")
);


-- CreateTable
CREATE TABLE "ActionServerBaseAutomation" (
    "action_id" BIGINT NOT NULL,
    "base_automation_id" BIGINT,

    CONSTRAINT "ActionServerBaseAutomation_pkey" PRIMARY KEY ("action_id")
);


-- CreateIndex
CREATE INDEX "BaseAutomation_model_id_idx" ON "BaseAutomation"("model_id");


-- CreateIndex
CREATE INDEX "BaseAutomation_trg_date_calendar_id_idx" ON "BaseAutomation"("trg_date_calendar_id");


-- CreateIndex
CREATE INDEX "BaseAutomation_trg_date_id_idx" ON "BaseAutomation"("trg_date_id");


-- CreateIndex
CREATE INDEX "BaseAutomation_trg_selection_field_id_idx" ON "BaseAutomation"("trg_selection_field_id");


-- CreateIndex
CREATE INDEX "AutomationTriggerField_ir_model_fields_id_base_automation_i_idx" ON "AutomationTriggerField"("ir_model_fields_id", "base_automation_id");


-- CreateIndex
CREATE INDEX "AutomationOnchangeField_ir_model_fields_id_base_automation__idx" ON "AutomationOnchangeField"("ir_model_fields_id", "base_automation_id");


-- CreateIndex
CREATE INDEX "ActionServerBaseAutomation_base_automation_id_idx" ON "ActionServerBaseAutomation"("base_automation_id");


-- AddForeignKey
ALTER TABLE "BaseAutomation" ADD CONSTRAINT "BaseAutomation_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ModelMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "BaseAutomation" ADD CONSTRAINT "BaseAutomation_trg_date_calendar_id_fkey" FOREIGN KEY ("trg_date_calendar_id") REFERENCES "ResourceCalendar"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "BaseAutomation" ADD CONSTRAINT "BaseAutomation_trg_date_id_fkey" FOREIGN KEY ("trg_date_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "BaseAutomation" ADD CONSTRAINT "BaseAutomation_trg_selection_field_id_fkey" FOREIGN KEY ("trg_selection_field_id") REFERENCES "ModelFieldSelection"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AutomationTriggerField" ADD CONSTRAINT "AutomationTriggerField_base_automation_id_fkey" FOREIGN KEY ("base_automation_id") REFERENCES "BaseAutomation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AutomationTriggerField" ADD CONSTRAINT "AutomationTriggerField_ir_model_fields_id_fkey" FOREIGN KEY ("ir_model_fields_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AutomationOnchangeField" ADD CONSTRAINT "AutomationOnchangeField_base_automation_id_fkey" FOREIGN KEY ("base_automation_id") REFERENCES "BaseAutomation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AutomationOnchangeField" ADD CONSTRAINT "AutomationOnchangeField_ir_model_fields_id_fkey" FOREIGN KEY ("ir_model_fields_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerBaseAutomation" ADD CONSTRAINT "ActionServerBaseAutomation_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "ActionServer"("action_id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ActionServerBaseAutomation" ADD CONSTRAINT "ActionServerBaseAutomation_base_automation_id_fkey" FOREIGN KEY ("base_automation_id") REFERENCES "BaseAutomation"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "BaseAutomation" ADD CONSTRAINT "BaseAutomation_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "BaseAutomation" ADD CONSTRAINT "BaseAutomation_trg_date_range_mode_check" CHECK (trg_date_range_mode IS NULL OR trg_date_range_mode IN ('after', 'before'));
ALTER TABLE "BaseAutomation" ADD CONSTRAINT "BaseAutomation_trg_date_range_type_check" CHECK (trg_date_range_type IS NULL OR trg_date_range_type IN ('minutes', 'hour', 'day', 'month'));
ALTER TABLE "BaseAutomation" ADD CONSTRAINT "BaseAutomation_trigger_check" CHECK (trigger IS NULL OR trigger IN ('on_stage_set', 'on_user_set', 'on_tag_set', 'on_state_set', 'on_priority_set', 'on_archive', 'on_unarchive', 'on_create', 'on_create_or_write', 'on_write', 'on_unlink', 'on_change', 'on_time', 'on_time_created', 'on_time_updated', 'on_message_received', 'on_message_sent', 'on_webhook'));

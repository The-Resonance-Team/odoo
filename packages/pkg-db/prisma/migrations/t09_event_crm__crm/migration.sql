-- Slice S8, addon `event_crm`: crm.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "EventLeadRequest" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "event_id" BIGINT NOT NULL,
    "processed_registration_id" INTEGER,

    CONSTRAINT "EventLeadRequest_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "EventLeadRule" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "event_id" BIGINT,
    "event_registration_filter" TEXT,
    "lead_creation_basis" TEXT NOT NULL,
    "lead_creation_trigger" TEXT NOT NULL,
    "lead_sales_team_id" BIGINT,
    "lead_type" TEXT NOT NULL,
    "lead_user_id" BIGINT,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "EventLeadRule_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CrmLeadEventRegistration" (
    "crm_lead_id" BIGINT NOT NULL,
    "event_registration_id" BIGINT NOT NULL,

    CONSTRAINT "CrmLeadEventRegistration_pkey" PRIMARY KEY ("crm_lead_id","event_registration_id")
);


-- CreateTable
CREATE TABLE "CrmTagEventLeadRule" (
    "event_lead_rule_id" BIGINT NOT NULL,
    "crm_tag_id" BIGINT NOT NULL,

    CONSTRAINT "CrmTagEventLeadRule_pkey" PRIMARY KEY ("event_lead_rule_id","crm_tag_id")
);


-- CreateTable
CREATE TABLE "EventLeadRequestEventLeadRule" (
    "event_lead_request_id" BIGINT NOT NULL,
    "event_lead_rule_id" BIGINT NOT NULL,

    CONSTRAINT "EventLeadRequestEventLeadRule_pkey" PRIMARY KEY ("event_lead_request_id","event_lead_rule_id")
);


-- CreateTable
CREATE TABLE "EventLeadRuleEventType" (
    "event_lead_rule_id" BIGINT NOT NULL,
    "event_type_id" BIGINT NOT NULL,

    CONSTRAINT "EventLeadRuleEventType_pkey" PRIMARY KEY ("event_lead_rule_id","event_type_id")
);


-- CreateTable
CREATE TABLE "CrmLeadEventCrm" (
    "crm_lead_id" BIGINT NOT NULL,
    "event_id" BIGINT,
    "event_lead_rule_id" BIGINT,

    CONSTRAINT "CrmLeadEventCrm_pkey" PRIMARY KEY ("crm_lead_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "event_lead_request__uniq_event" ON "EventLeadRequest"("event_id");


-- CreateIndex
CREATE INDEX "EventLeadRule_company_id_idx" ON "EventLeadRule"("company_id");


-- CreateIndex
CREATE INDEX "EventLeadRule_event_id_idx" ON "EventLeadRule"("event_id");


-- CreateIndex
CREATE INDEX "EventLeadRule_lead_sales_team_id_idx" ON "EventLeadRule"("lead_sales_team_id");


-- CreateIndex
CREATE INDEX "EventLeadRule_lead_user_id_idx" ON "EventLeadRule"("lead_user_id");


-- CreateIndex
CREATE INDEX "CrmLeadEventRegistration_event_registration_id_crm_lead_id_idx" ON "CrmLeadEventRegistration"("event_registration_id", "crm_lead_id");


-- CreateIndex
CREATE INDEX "CrmTagEventLeadRule_crm_tag_id_event_lead_rule_id_idx" ON "CrmTagEventLeadRule"("crm_tag_id", "event_lead_rule_id");


-- CreateIndex
CREATE INDEX "EventLeadRequestEventLeadRule_event_lead_rule_id_event_lead_idx" ON "EventLeadRequestEventLeadRule"("event_lead_rule_id", "event_lead_request_id");


-- CreateIndex
CREATE INDEX "EventLeadRuleEventType_event_type_id_event_lead_rule_id_idx" ON "EventLeadRuleEventType"("event_type_id", "event_lead_rule_id");


-- CreateIndex
CREATE INDEX "CrmLeadEventCrm_event_id_idx" ON "CrmLeadEventCrm"("event_id");


-- CreateIndex
CREATE INDEX "CrmLeadEventCrm_event_lead_rule_id_idx" ON "CrmLeadEventCrm"("event_lead_rule_id");


-- AddForeignKey
ALTER TABLE "EventLeadRequest" ADD CONSTRAINT "EventLeadRequest_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventLeadRule" ADD CONSTRAINT "EventLeadRule_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventLeadRule" ADD CONSTRAINT "EventLeadRule_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventLeadRule" ADD CONSTRAINT "EventLeadRule_lead_sales_team_id_fkey" FOREIGN KEY ("lead_sales_team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventLeadRule" ADD CONSTRAINT "EventLeadRule_lead_user_id_fkey" FOREIGN KEY ("lead_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadEventRegistration" ADD CONSTRAINT "CrmLeadEventRegistration_crm_lead_id_fkey" FOREIGN KEY ("crm_lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadEventRegistration" ADD CONSTRAINT "CrmLeadEventRegistration_event_registration_id_fkey" FOREIGN KEY ("event_registration_id") REFERENCES "EventRegistration"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmTagEventLeadRule" ADD CONSTRAINT "CrmTagEventLeadRule_event_lead_rule_id_fkey" FOREIGN KEY ("event_lead_rule_id") REFERENCES "EventLeadRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmTagEventLeadRule" ADD CONSTRAINT "CrmTagEventLeadRule_crm_tag_id_fkey" FOREIGN KEY ("crm_tag_id") REFERENCES "CrmTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventLeadRequestEventLeadRule" ADD CONSTRAINT "EventLeadRequestEventLeadRule_event_lead_request_id_fkey" FOREIGN KEY ("event_lead_request_id") REFERENCES "EventLeadRequest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventLeadRequestEventLeadRule" ADD CONSTRAINT "EventLeadRequestEventLeadRule_event_lead_rule_id_fkey" FOREIGN KEY ("event_lead_rule_id") REFERENCES "EventLeadRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventLeadRuleEventType" ADD CONSTRAINT "EventLeadRuleEventType_event_lead_rule_id_fkey" FOREIGN KEY ("event_lead_rule_id") REFERENCES "EventLeadRule"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "EventLeadRuleEventType" ADD CONSTRAINT "EventLeadRuleEventType_event_type_id_fkey" FOREIGN KEY ("event_type_id") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadEventCrm" ADD CONSTRAINT "CrmLeadEventCrm_crm_lead_id_fkey" FOREIGN KEY ("crm_lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadEventCrm" ADD CONSTRAINT "CrmLeadEventCrm_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "EventEvent"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadEventCrm" ADD CONSTRAINT "CrmLeadEventCrm_event_lead_rule_id_fkey" FOREIGN KEY ("event_lead_rule_id") REFERENCES "EventLeadRule"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "EventLeadRule" ADD CONSTRAINT "EventLeadRule_lead_creation_basis_check" CHECK ("lead_creation_basis" IS NULL OR "lead_creation_basis" IN ('attendee', 'order'));
ALTER TABLE "EventLeadRule" ADD CONSTRAINT "EventLeadRule_lead_creation_trigger_check" CHECK ("lead_creation_trigger" IS NULL OR "lead_creation_trigger" IN ('create', 'confirm', 'done'));
ALTER TABLE "EventLeadRule" ADD CONSTRAINT "EventLeadRule_lead_type_check" CHECK ("lead_type" IS NULL OR "lead_type" IN ('lead', 'opportunity'));
ALTER TABLE "EventLeadRule" ADD CONSTRAINT "EventLeadRule_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');

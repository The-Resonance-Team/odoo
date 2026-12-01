-- Slice S22, addon `l10n_fr_pdp`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_fr_pdp_reports_flow" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "due_period_end" DATE NOT NULL,
    "due_period_start" DATE NOT NULL,
    "error_move_message" TEXT,
    "initial_flow_id" BIGINT,
    "name" TEXT,
    "operation_type" TEXT NOT NULL,
    "pdp_flow_id" TEXT,
    "period_end" DATE NOT NULL,
    "period_start" DATE NOT NULL,
    "periodicity_code" TEXT,
    "report_type" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "transport_message" TEXT,
    "transport_status" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_fr_pdp_reports_flow_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "sent_account_move__pdp_flow" (
    "flow_id" BIGINT NOT NULL,
    "move_id" BIGINT NOT NULL,

    CONSTRAINT "sent_account_move__pdp_flow_pkey" PRIMARY KEY ("flow_id","move_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nFrPdp" (
    "company_id" BIGINT NOT NULL,
    "l10n_fr_f10_enable_reporting" BOOLEAN,
    "l10n_fr_pdp_annuaire_start_date" DATE,
    "l10n_fr_pdp_periodicity" TEXT NOT NULL,
    "l10n_fr_pdp_pilot_phase" BOOLEAN,
    "l10n_fr_pdp_send_to_ppf" BOOLEAN,
    "pdp_authentication_uuid" TEXT,
    "pdp_kyc_status" TEXT,

    CONSTRAINT "CompanyL10nFrPdp_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nFrPdp" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_fr_pdp_flow_10_operation_type" TEXT,
    "l10n_fr_pdp_flow_10_report_type" TEXT,
    "l10n_fr_pdp_has_error" BOOLEAN,
    "l10n_fr_pdp_last_flow_id" BIGINT,
    "l10n_fr_pdp_status" TEXT,
    "pdp_lifecycle_residual" DECIMAL,
    "pdp_ppf_lifecycle_state" TEXT,
    "pdp_ppf_move_state" TEXT,
    "peppol_move_state" TEXT,

    CONSTRAINT "AccountMoveL10nFrPdp_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountPeppolResponseL10nFrPdp" (
    "account_peppol_response_id" BIGINT NOT NULL,
    "pdp_flow_number" TEXT,
    "pdp_issue_date" TIMESTAMPTZ(6),
    "pdp_payment_info" JSONB,
    "pdp_ppf_state" TEXT,
    "pdp_ref_response_code" TEXT,
    "pdp_ref_uuid" TEXT,
    "pdp_status_info" TEXT,

    CONSTRAINT "AccountPeppolResponseL10nFrPdp_pkey" PRIMARY KEY ("account_peppol_response_id")
);


-- CreateIndex
CREATE INDEX "l10n_fr_pdp_reports_flow_company_id_idx" ON "l10n_fr_pdp_reports_flow"("company_id");


-- CreateIndex
CREATE INDEX "l10n_fr_pdp_reports_flow_initial_flow_id_idx" ON "l10n_fr_pdp_reports_flow"("initial_flow_id");


-- CreateIndex
CREATE INDEX "sent_account_move__pdp_flow_move_id_flow_id_idx" ON "sent_account_move__pdp_flow"("move_id", "flow_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nFrPdp_l10n_fr_pdp_last_flow_id_idx" ON "AccountMoveL10nFrPdp"("l10n_fr_pdp_last_flow_id");


-- AddForeignKey
ALTER TABLE "l10n_fr_pdp_reports_flow" ADD CONSTRAINT "l10n_fr_pdp_reports_flow_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_fr_pdp_reports_flow" ADD CONSTRAINT "l10n_fr_pdp_reports_flow_initial_flow_id_fkey" FOREIGN KEY ("initial_flow_id") REFERENCES "l10n_fr_pdp_reports_flow"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sent_account_move__pdp_flow" ADD CONSTRAINT "sent_account_move__pdp_flow_flow_id_fkey" FOREIGN KEY ("flow_id") REFERENCES "l10n_fr_pdp_reports_flow"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "sent_account_move__pdp_flow" ADD CONSTRAINT "sent_account_move__pdp_flow_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nFrPdp" ADD CONSTRAINT "CompanyL10nFrPdp_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nFrPdp" ADD CONSTRAINT "AccountMoveL10nFrPdp_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nFrPdp" ADD CONSTRAINT "AccountMoveL10nFrPdp_l10n_fr_pdp_last_flow_id_fkey" FOREIGN KEY ("l10n_fr_pdp_last_flow_id") REFERENCES "l10n_fr_pdp_reports_flow"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPeppolResponseL10nFrPdp" ADD CONSTRAINT "AccountPeppolResponseL10nFrPdp_account_peppol_response_id_fkey" FOREIGN KEY ("account_peppol_response_id") REFERENCES "account_peppol_response"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_fr_pdp_reports_flow" ADD CONSTRAINT "l10n_fr_pdp_reports_flow_operation_type_check" CHECK ("operation_type" IS NULL OR "operation_type" IN ('sale', 'purchase'));
ALTER TABLE "l10n_fr_pdp_reports_flow" ADD CONSTRAINT "l10n_fr_pdp_reports_flow_report_type_check" CHECK ("report_type" IS NULL OR "report_type" IN ('transaction', 'payment'));
ALTER TABLE "CompanyL10nFrPdp" ADD CONSTRAINT "CompanyL10nFrPdp_l10n_fr_pdp_periodicity_check" CHECK ("l10n_fr_pdp_periodicity" IS NULL OR "l10n_fr_pdp_periodicity" IN ('normal_monthly', 'normal_quarterly', 'simplified_monthly', 'simplified_bimonthly'));
ALTER TABLE "CompanyL10nFrPdp" ADD CONSTRAINT "CompanyL10nFrPdp_pdp_kyc_status_check" CHECK ("pdp_kyc_status" IS NULL OR "pdp_kyc_status" IN ('processing', 'success', 'fail'));
ALTER TABLE "AccountMoveL10nFrPdp" ADD CONSTRAINT "AccountMoveL10nFrPdp_l10n_fr_pdp_flow_10_operation_type_check" CHECK ("l10n_fr_pdp_flow_10_operation_type" IS NULL OR "l10n_fr_pdp_flow_10_operation_type" IN ('sale', 'purchase'));
ALTER TABLE "AccountMoveL10nFrPdp" ADD CONSTRAINT "AccountMoveL10nFrPdp_l10n_fr_pdp_flow_10_report_type_check" CHECK ("l10n_fr_pdp_flow_10_report_type" IS NULL OR "l10n_fr_pdp_flow_10_report_type" IN ('transaction', 'payment'));
ALTER TABLE "AccountMoveL10nFrPdp" ADD CONSTRAINT "AccountMoveL10nFrPdp_pdp_ppf_lifecycle_state_check" CHECK ("pdp_ppf_lifecycle_state" IS NULL OR "pdp_ppf_lifecycle_state" IN ('in_progress', 'sent', 'done', 'error'));
ALTER TABLE "AccountMoveL10nFrPdp" ADD CONSTRAINT "AccountMoveL10nFrPdp_pdp_ppf_move_state_check" CHECK ("pdp_ppf_move_state" IS NULL OR "pdp_ppf_move_state" IN ('in_progress', 'sent', 'done', 'error'));
ALTER TABLE "AccountPeppolResponseL10nFrPdp" ADD CONSTRAINT "AccountPeppolResponseL10nFrPdp_pdp_flow_number_check" CHECK ("pdp_flow_number" IS NULL OR "pdp_flow_number" IN ('1', '2', '6', '10'));
ALTER TABLE "AccountPeppolResponseL10nFrPdp" ADD CONSTRAINT "AccountPeppolResponseL10nFrPdp_pdp_ppf_state_check" CHECK ("pdp_ppf_state" IS NULL OR "pdp_ppf_state" IN ('sent', 'received', 'error'));

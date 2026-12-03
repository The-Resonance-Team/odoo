-- Slice S24, addon `l10n_sa_edi`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_sa_edi_document" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "attachment_id" BIGINT,
    "company_id" BIGINT NOT NULL,
    "journal_id" BIGINT NOT NULL,
    "l10n_sa_chain_index" INTEGER,
    "message" JSONB,
    "res_id" BIGINT NOT NULL,
    "res_model" TEXT NOT NULL,
    "state" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_sa_edi_document_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_sa_edi_log" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "attachment_name" TEXT,
    "is_test" BOOLEAN,
    "l10n_sa_edi_document_id" BIGINT,
    "message" JSONB,
    "state" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_sa_edi_log_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_sa_edi_transaction_type" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_sa_edi_transaction_type_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "account_move_l10n_sa_edi_transaction_type_rel" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_sa_edi_transaction_type_id" BIGINT NOT NULL,

    CONSTRAINT "account_move_l10n_sa_edi_transaction_type_rel_pkey" PRIMARY KEY ("account_move_id","l10n_sa_edi_transaction_type_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nSaEdi" (
    "partner_id" BIGINT NOT NULL,
    "l10n_sa_edi_building_number" TEXT,
    "l10n_sa_edi_plot_identification" TEXT,

    CONSTRAINT "PartnerL10nSaEdi_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nSaEdi" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_sa_chain_sequence_id" BIGINT,
    "l10n_sa_compliance_checks_passed" BOOLEAN,
    "l10n_sa_compliance_csid_certificate_id" BIGINT,
    "l10n_sa_compliance_csid_json" TEXT,
    "l10n_sa_csr_errors" TEXT,
    "l10n_sa_latest_submission_hash" TEXT,
    "l10n_sa_production_csid_certificate_id" BIGINT,
    "l10n_sa_production_csid_json" TEXT,

    CONSTRAINT "AccountJournalL10nSaEdi_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nSaEdi" (
    "company_id" BIGINT NOT NULL,
    "l10n_sa_api_mode" TEXT NOT NULL,
    "l10n_sa_edi_is_production" BOOLEAN,
    "l10n_sa_private_key_id" BIGINT,

    CONSTRAINT "CompanyL10nSaEdi_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "l10n_sa_edi_document_attachment_id_idx" ON "l10n_sa_edi_document"("attachment_id");


-- CreateIndex
CREATE INDEX "l10n_sa_edi_document_company_id_idx" ON "l10n_sa_edi_document"("company_id");


-- CreateIndex
CREATE INDEX "l10n_sa_edi_document_journal_id_idx" ON "l10n_sa_edi_document"("journal_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_sa_edi_document__unique_record" ON "l10n_sa_edi_document"("res_model", "res_id");


-- CreateIndex
CREATE INDEX "l10n_sa_edi_log_l10n_sa_edi_document_id_idx" ON "l10n_sa_edi_log"("l10n_sa_edi_document_id");


-- CreateIndex
CREATE INDEX "account_move_l10n_sa_edi_transaction_type_rel_l10n_sa_edi_t_idx" ON "account_move_l10n_sa_edi_transaction_type_rel"("l10n_sa_edi_transaction_type_id", "account_move_id");


-- CreateIndex
CREATE INDEX "AccountJournalL10nSaEdi_l10n_sa_chain_sequence_id_idx" ON "AccountJournalL10nSaEdi"("l10n_sa_chain_sequence_id");


-- CreateIndex
CREATE INDEX "AccountJournalL10nSaEdi_l10n_sa_compliance_csid_certificate_idx" ON "AccountJournalL10nSaEdi"("l10n_sa_compliance_csid_certificate_id");


-- CreateIndex
CREATE INDEX "AccountJournalL10nSaEdi_l10n_sa_production_csid_certificate_idx" ON "AccountJournalL10nSaEdi"("l10n_sa_production_csid_certificate_id");


-- CreateIndex
CREATE INDEX "CompanyL10nSaEdi_l10n_sa_private_key_id_idx" ON "CompanyL10nSaEdi"("l10n_sa_private_key_id");


-- AddForeignKey
ALTER TABLE "l10n_sa_edi_document" ADD CONSTRAINT "l10n_sa_edi_document_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_sa_edi_document" ADD CONSTRAINT "l10n_sa_edi_document_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_sa_edi_document" ADD CONSTRAINT "l10n_sa_edi_document_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "AccountJournal"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_sa_edi_log" ADD CONSTRAINT "l10n_sa_edi_log_l10n_sa_edi_document_id_fkey" FOREIGN KEY ("l10n_sa_edi_document_id") REFERENCES "l10n_sa_edi_document"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_move_l10n_sa_edi_transaction_type_rel" ADD CONSTRAINT "account_move_l10n_sa_edi_transaction_type_rel_account_8953a8750" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_move_l10n_sa_edi_transaction_type_rel" ADD CONSTRAINT "account_move_l10n_sa_edi_transaction_type_rel_l10n_sa_9a32bc028" FOREIGN KEY ("l10n_sa_edi_transaction_type_id") REFERENCES "l10n_sa_edi_transaction_type"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nSaEdi" ADD CONSTRAINT "PartnerL10nSaEdi_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nSaEdi" ADD CONSTRAINT "AccountJournalL10nSaEdi_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nSaEdi" ADD CONSTRAINT "AccountJournalL10nSaEdi_l10n_sa_chain_sequence_id_fkey" FOREIGN KEY ("l10n_sa_chain_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nSaEdi" ADD CONSTRAINT "AccountJournalL10nSaEdi_l10n_sa_compliance_csid_certificat_fkey" FOREIGN KEY ("l10n_sa_compliance_csid_certificate_id") REFERENCES "Certificate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nSaEdi" ADD CONSTRAINT "AccountJournalL10nSaEdi_l10n_sa_production_csid_certificat_fkey" FOREIGN KEY ("l10n_sa_production_csid_certificate_id") REFERENCES "Certificate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nSaEdi" ADD CONSTRAINT "CompanyL10nSaEdi_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nSaEdi" ADD CONSTRAINT "CompanyL10nSaEdi_l10n_sa_private_key_id_fkey" FOREIGN KEY ("l10n_sa_private_key_id") REFERENCES "CertificateKey"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_sa_edi_document" ADD CONSTRAINT "l10n_sa_edi_document_message_object_check" CHECK ("message" IS NULL OR jsonb_typeof("message") = 'object');
ALTER TABLE "l10n_sa_edi_document" ADD CONSTRAINT "l10n_sa_edi_document_res_model_check" CHECK ("res_model" IS NULL OR "res_model" IN ('account.move', 'pos.order'));
ALTER TABLE "l10n_sa_edi_log" ADD CONSTRAINT "l10n_sa_edi_log_message_object_check" CHECK ("message" IS NULL OR jsonb_typeof("message") = 'object');
ALTER TABLE "l10n_sa_edi_transaction_type" ADD CONSTRAINT "l10n_sa_edi_transaction_type_code_check" CHECK ("code" IS NULL OR "code" IN ('export', 'summary', 'nominal'));
ALTER TABLE "l10n_sa_edi_transaction_type" ADD CONSTRAINT "l10n_sa_edi_transaction_type_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "CompanyL10nSaEdi" ADD CONSTRAINT "CompanyL10nSaEdi_l10n_sa_api_mode_check" CHECK ("l10n_sa_api_mode" IS NULL OR "l10n_sa_api_mode" IN ('sandbox', 'preprod', 'prod'));
ALTER TABLE "PartnerL10nSaEdi" ADD CONSTRAINT "res_partner__check_l10n_sa_edi_building_number" CHECK (l10n_sa_edi_building_number IS NULL OR l10n_sa_edi_building_number ~ '^[0-9]{4}$');
ALTER TABLE "PartnerL10nSaEdi" ADD CONSTRAINT "res_partner__check_l10n_sa_edi_plot_number" CHECK (l10n_sa_edi_plot_identification IS NULL OR l10n_sa_edi_plot_identification ~ '^[0-9]{4}$');

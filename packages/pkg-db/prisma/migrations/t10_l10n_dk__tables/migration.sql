-- Slice S22, addon `l10n_dk`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "nemhandel_response" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "move_id" BIGINT,
    "nemhandel_message_uuid" TEXT,
    "nemhandel_state" TEXT,
    "response_code" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "nemhandel_response_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nDk" (
    "company_id" BIGINT NOT NULL,
    "l10n_dk_nemhandel_proxy_state" TEXT NOT NULL,
    "nemhandel_contact_email" TEXT,
    "nemhandel_phone_number" TEXT,
    "nemhandel_purchase_journal_id" BIGINT,

    CONSTRAINT "CompanyL10nDk_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nDk" (
    "account_journal_id" BIGINT NOT NULL,
    "is_nemhandel_journal" BOOLEAN,

    CONSTRAINT "AccountJournalL10nDk_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nDk" (
    "account_move_id" BIGINT NOT NULL,
    "nemhandel_message_uuid" TEXT,
    "nemhandel_move_state" TEXT,

    CONSTRAINT "AccountMoveL10nDk_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountEdiProxyClientUserL10nDk" (
    "account_edi_proxy_client_user_id" BIGINT NOT NULL,
    "nemhandel_verification_code" TEXT,

    CONSTRAINT "AccountEdiProxyClientUserL10nDk_pkey" PRIMARY KEY ("account_edi_proxy_client_user_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nDk" (
    "partner_id" BIGINT NOT NULL,
    "invoice_sending_method" JSONB,
    "nemhandel_identifier_type" TEXT,
    "nemhandel_identifier_value" TEXT,
    "nemhandel_supported_documents" JSONB,
    "nemhandel_verification_state" JSONB,

    CONSTRAINT "PartnerL10nDk_pkey" PRIMARY KEY ("partner_id")
);


-- CreateIndex
CREATE INDEX "nemhandel_response_move_id_idx" ON "nemhandel_response"("move_id");


-- CreateIndex
CREATE INDEX "CompanyL10nDk_nemhandel_purchase_journal_id_idx" ON "CompanyL10nDk"("nemhandel_purchase_journal_id");


-- AddForeignKey
ALTER TABLE "nemhandel_response" ADD CONSTRAINT "nemhandel_response_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nDk" ADD CONSTRAINT "CompanyL10nDk_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nDk" ADD CONSTRAINT "CompanyL10nDk_nemhandel_purchase_journal_id_fkey" FOREIGN KEY ("nemhandel_purchase_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nDk" ADD CONSTRAINT "AccountJournalL10nDk_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nDk" ADD CONSTRAINT "AccountMoveL10nDk_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountEdiProxyClientUserL10nDk" ADD CONSTRAINT "AccountEdiProxyClientUserL10nDk_account_edi_proxy_client_u_fkey" FOREIGN KEY ("account_edi_proxy_client_user_id") REFERENCES "AccountEdiProxyClientUser"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nDk" ADD CONSTRAINT "PartnerL10nDk_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "nemhandel_response" ADD CONSTRAINT "nemhandel_response_nemhandel_state_check" CHECK ("nemhandel_state" IS NULL OR "nemhandel_state" IN ('processing', 'done', 'error', 'not_serviced'));
ALTER TABLE "nemhandel_response" ADD CONSTRAINT "nemhandel_response_response_code_check" CHECK ("response_code" IS NULL OR "response_code" IN ('BusinessAccept', 'BusinessReject'));
ALTER TABLE "CompanyL10nDk" ADD CONSTRAINT "CompanyL10nDk_l10n_dk_nemhandel_proxy_state_check" CHECK ("l10n_dk_nemhandel_proxy_state" IS NULL OR "l10n_dk_nemhandel_proxy_state" IN ('not_registered', 'in_verification', 'receiver', 'rejected'));
ALTER TABLE "AccountMoveL10nDk" ADD CONSTRAINT "AccountMoveL10nDk_nemhandel_move_state_check" CHECK ("nemhandel_move_state" IS NULL OR "nemhandel_move_state" IN ('ready', 'to_send', 'processing', 'done', 'BusinessAccept', 'BusinessReject', 'error'));
ALTER TABLE "PartnerL10nDk" ADD CONSTRAINT "PartnerL10nDk_nemhandel_identifier_type_check" CHECK ("nemhandel_identifier_type" IS NULL OR "nemhandel_identifier_type" IN ('0088', '0184', '9918', '0198'));

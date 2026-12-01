-- Slice S14, addon `account_peppol`: peppol.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S14".

-- CreateTable
CREATE TABLE "account_peppol_clarification" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "list_identifier" TEXT,
    "name" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_peppol_clarification_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "account_peppol_response" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "move_id" BIGINT,
    "peppol_message_uuid" TEXT,
    "peppol_state" TEXT,
    "response_code" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "account_peppol_response_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyAccountPeppol" (
    "company_id" BIGINT NOT NULL,
    "account_peppol_contact_email" TEXT,
    "account_peppol_migration_key" TEXT,
    "account_peppol_phone_number" TEXT,
    "account_peppol_proxy_state" TEXT NOT NULL,
    "peppol_external_provider" TEXT,
    "peppol_metadata" JSONB,
    "peppol_metadata_updated_at" TIMESTAMPTZ(6),
    "peppol_purchase_journal_id" BIGINT,

    CONSTRAINT "CompanyAccountPeppol_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountJournalAccountPeppol" (
    "account_journal_id" BIGINT NOT NULL,
    "is_peppol_journal" BOOLEAN,

    CONSTRAINT "AccountJournalAccountPeppol_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountMoveAccountPeppol" (
    "account_move_id" BIGINT NOT NULL,
    "peppol_message_uuid" TEXT,
    "peppol_move_state" TEXT,

    CONSTRAINT "AccountMoveAccountPeppol_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerAccountPeppol" (
    "partner_id" BIGINT NOT NULL,
    "invoice_sending_method" JSONB,
    "peppol_supported_documents" JSONB,
    "peppol_verification_state" JSONB,
    "routing_scheme" TEXT,

    CONSTRAINT "PartnerAccountPeppol_pkey" PRIMARY KEY ("partner_id")
);


-- CreateIndex
CREATE INDEX "account_peppol_response_move_id_idx" ON "account_peppol_response"("move_id");


-- CreateIndex
CREATE INDEX "account_peppol_response_peppol_message_uuid_idx" ON "account_peppol_response"("peppol_message_uuid");


-- CreateIndex
CREATE INDEX "CompanyAccountPeppol_peppol_purchase_journal_id_idx" ON "CompanyAccountPeppol"("peppol_purchase_journal_id");


-- CreateIndex
CREATE INDEX "AccountMoveAccountPeppol_peppol_message_uuid_idx" ON "AccountMoveAccountPeppol"("peppol_message_uuid");


-- AddForeignKey
ALTER TABLE "account_peppol_response" ADD CONSTRAINT "account_peppol_response_move_id_fkey" FOREIGN KEY ("move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccountPeppol" ADD CONSTRAINT "CompanyAccountPeppol_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyAccountPeppol" ADD CONSTRAINT "CompanyAccountPeppol_peppol_purchase_journal_id_fkey" FOREIGN KEY ("peppol_purchase_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalAccountPeppol" ADD CONSTRAINT "AccountJournalAccountPeppol_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveAccountPeppol" ADD CONSTRAINT "AccountMoveAccountPeppol_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerAccountPeppol" ADD CONSTRAINT "PartnerAccountPeppol_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "account_peppol_clarification" ADD CONSTRAINT "account_peppol_clarification_list_identifier_check" CHECK ("list_identifier" IS NULL OR "list_identifier" IN ('OPStatusReason', 'OPStatusAction'));
ALTER TABLE "account_peppol_response" ADD CONSTRAINT "account_peppol_response_peppol_state_check" CHECK ("peppol_state" IS NULL OR "peppol_state" IN ('processing', 'done', 'error', 'not_serviced'));
ALTER TABLE "CompanyAccountPeppol" ADD CONSTRAINT "CompanyAccountPeppol_account_peppol_proxy_state_check" CHECK ("account_peppol_proxy_state" IS NULL OR "account_peppol_proxy_state" IN ('not_registered', 'sender', 'smp_registration', 'receiver', 'rejected'));

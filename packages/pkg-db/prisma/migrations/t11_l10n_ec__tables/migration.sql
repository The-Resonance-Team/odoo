-- Slice S23, addon `l10n_ec`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "l10n_ec_sri_payment" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "code" TEXT,
    "name" JSONB,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ec_sri_payment_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nEc" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_ec_emission" TEXT,
    "l10n_ec_emission_address_id" BIGINT,
    "l10n_ec_entity" TEXT,

    CONSTRAINT "AccountJournalL10nEc_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nEc" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_ec_sri_payment_id" BIGINT,

    CONSTRAINT "AccountMoveL10nEc_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "L10nLatamDocumentTypeL10nEc" (
    "l10n_latam_document_type_id" BIGINT NOT NULL,
    "l10n_ec_check_format" BOOLEAN,

    CONSTRAINT "L10nLatamDocumentTypeL10nEc_pkey" PRIMARY KEY ("l10n_latam_document_type_id")
);


-- CreateIndex
CREATE INDEX "AccountJournalL10nEc_l10n_ec_emission_address_id_idx" ON "AccountJournalL10nEc"("l10n_ec_emission_address_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nEc_l10n_ec_sri_payment_id_idx" ON "AccountMoveL10nEc"("l10n_ec_sri_payment_id");


-- AddForeignKey
ALTER TABLE "AccountJournalL10nEc" ADD CONSTRAINT "AccountJournalL10nEc_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nEc" ADD CONSTRAINT "AccountJournalL10nEc_l10n_ec_emission_address_id_fkey" FOREIGN KEY ("l10n_ec_emission_address_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEc" ADD CONSTRAINT "AccountMoveL10nEc_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nEc" ADD CONSTRAINT "AccountMoveL10nEc_l10n_ec_sri_payment_id_fkey" FOREIGN KEY ("l10n_ec_sri_payment_id") REFERENCES "l10n_ec_sri_payment"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamDocumentTypeL10nEc" ADD CONSTRAINT "L10nLatamDocumentTypeL10nEc_l10n_latam_document_type_id_fkey" FOREIGN KEY ("l10n_latam_document_type_id") REFERENCES "l10n_latam_document_type"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_ec_sri_payment" ADD CONSTRAINT "l10n_ec_sri_payment_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');

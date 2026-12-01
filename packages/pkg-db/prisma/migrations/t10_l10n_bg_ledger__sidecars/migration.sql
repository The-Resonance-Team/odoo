-- Slice S22, addon `l10n_bg_ledger`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "AccountJournalL10nBgLedger" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_bg_credit_notes" TEXT,
    "l10n_bg_customer_invoice" TEXT,
    "l10n_bg_debit_notes" TEXT,

    CONSTRAINT "AccountJournalL10nBgLedger_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nBgLedger" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_bg_document_type" TEXT,
    "l10n_bg_exemption_reason" TEXT,

    CONSTRAINT "AccountMoveL10nBgLedger_pkey" PRIMARY KEY ("account_move_id")
);


-- AddForeignKey
ALTER TABLE "AccountJournalL10nBgLedger" ADD CONSTRAINT "AccountJournalL10nBgLedger_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nBgLedger" ADD CONSTRAINT "AccountMoveL10nBgLedger_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nBgLedger" ADD CONSTRAINT "AccountMoveL10nBgLedger_l10n_bg_exemption_reason_check" CHECK ("l10n_bg_exemption_reason" IS NULL OR "l10n_bg_exemption_reason" IN ('01', '02', '03'));

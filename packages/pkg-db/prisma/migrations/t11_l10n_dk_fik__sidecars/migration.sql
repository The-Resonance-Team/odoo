-- Slice S22, addon `l10n_dk_fik`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "AccountJournalL10nDkFik" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_dk_fik_creditor_number" TEXT,

    CONSTRAINT "AccountJournalL10nDkFik_pkey" PRIMARY KEY ("account_journal_id")
);


-- AddForeignKey
ALTER TABLE "AccountJournalL10nDkFik" ADD CONSTRAINT "AccountJournalL10nDkFik_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


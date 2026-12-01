-- Slice S4, addon `account_debit_note`: debit sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "AccountJournalAccountDebitNote" (
    "account_journal_id" BIGINT NOT NULL,
    "debit_sequence" BOOLEAN,

    CONSTRAINT "AccountJournalAccountDebitNote_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountMoveAccountDebitNote" (
    "account_move_id" BIGINT NOT NULL,
    "debit_origin_id" BIGINT,

    CONSTRAINT "AccountMoveAccountDebitNote_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateIndex
CREATE INDEX "AccountMoveAccountDebitNote_debit_origin_id_idx" ON "AccountMoveAccountDebitNote"("debit_origin_id");


-- AddForeignKey
ALTER TABLE "AccountJournalAccountDebitNote" ADD CONSTRAINT "AccountJournalAccountDebitNote_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveAccountDebitNote" ADD CONSTRAINT "AccountMoveAccountDebitNote_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveAccountDebitNote" ADD CONSTRAINT "AccountMoveAccountDebitNote_debit_origin_id_fkey" FOREIGN KEY ("debit_origin_id") REFERENCES "AccountMove"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


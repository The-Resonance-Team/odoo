-- Slice S4, addon `account_check_printing`: check sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "CompanyAccountCheckPrinting" (
    "company_id" BIGINT NOT NULL,
    "account_check_printing_date_label" BOOLEAN,
    "account_check_printing_layout" TEXT,
    "account_check_printing_margin_left" DOUBLE PRECISION,
    "account_check_printing_margin_right" DOUBLE PRECISION,
    "account_check_printing_margin_top" DOUBLE PRECISION,
    "account_check_printing_multi_stub" BOOLEAN,

    CONSTRAINT "CompanyAccountCheckPrinting_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountJournalAccountCheckPrinting" (
    "account_journal_id" BIGINT NOT NULL,
    "bank_check_printing_layout" TEXT,
    "check_manual_sequencing" BOOLEAN,
    "check_sequence_id" BIGINT,

    CONSTRAINT "AccountJournalAccountCheckPrinting_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentAccountCheckPrinting" (
    "account_payment_id" BIGINT NOT NULL,
    "check_amount_in_words" TEXT,
    "check_number" TEXT,

    CONSTRAINT "AccountPaymentAccountCheckPrinting_pkey" PRIMARY KEY ("account_payment_id")
);


-- CreateIndex
CREATE INDEX "AccountJournalAccountCheckPrinting_check_sequence_id_idx" ON "AccountJournalAccountCheckPrinting"("check_sequence_id");


-- AddForeignKey
ALTER TABLE "CompanyAccountCheckPrinting" ADD CONSTRAINT "CompanyAccountCheckPrinting_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalAccountCheckPrinting" ADD CONSTRAINT "AccountJournalAccountCheckPrinting_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalAccountCheckPrinting" ADD CONSTRAINT "AccountJournalAccountCheckPrinting_check_sequence_id_fkey" FOREIGN KEY ("check_sequence_id") REFERENCES "RecordSequence"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentAccountCheckPrinting" ADD CONSTRAINT "AccountPaymentAccountCheckPrinting_account_payment_id_fkey" FOREIGN KEY ("account_payment_id") REFERENCES "AccountPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- Slice S22, addon `l10n_se`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "AccountJournalL10nSe" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_se_invoice_ocr_length" INTEGER,

    CONSTRAINT "AccountJournalL10nSe_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nSe" (
    "partner_id" BIGINT NOT NULL,
    "l10n_se_check_vendor_ocr" BOOLEAN,
    "l10n_se_default_vendor_payment_ref" TEXT,

    CONSTRAINT "PartnerL10nSe_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "AccountJournalL10nSe" ADD CONSTRAINT "AccountJournalL10nSe_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nSe" ADD CONSTRAINT "PartnerL10nSe_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

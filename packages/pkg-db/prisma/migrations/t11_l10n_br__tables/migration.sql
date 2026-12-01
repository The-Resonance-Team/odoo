-- Slice S23, addon `l10n_br`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "l10n_br_zip_range" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "city_id" BIGINT NOT NULL,
    "end" TEXT NOT NULL,
    "start" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_br_zip_range_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nBr" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_br_invoice_serial" TEXT,

    CONSTRAINT "AccountJournalL10nBr_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nBr" (
    "company_id" BIGINT NOT NULL,
    "l10n_br_nire_code" TEXT,

    CONSTRAINT "CompanyL10nBr_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nBr" (
    "partner_id" BIGINT NOT NULL,
    "l10n_br_ie_code" TEXT,
    "l10n_br_im_code" TEXT,
    "l10n_br_isuf_code" TEXT,

    CONSTRAINT "PartnerL10nBr_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "PartnerBankAccountL10nBr" (
    "partner_bank_account_id" BIGINT NOT NULL,
    "proxy_type" TEXT,

    CONSTRAINT "PartnerBankAccountL10nBr_pkey" PRIMARY KEY ("partner_bank_account_id")
);


-- CreateIndex
CREATE INDEX "l10n_br_zip_range_city_id_idx" ON "l10n_br_zip_range"("city_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_br_zip_range__uniq_start" ON "l10n_br_zip_range"("start");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_br_zip_range__uniq_end" ON "l10n_br_zip_range"("end");


-- AddForeignKey
ALTER TABLE "l10n_br_zip_range" ADD CONSTRAINT "l10n_br_zip_range_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "City"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nBr" ADD CONSTRAINT "AccountJournalL10nBr_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nBr" ADD CONSTRAINT "CompanyL10nBr_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nBr" ADD CONSTRAINT "PartnerL10nBr_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerBankAccountL10nBr" ADD CONSTRAINT "PartnerBankAccountL10nBr_partner_bank_account_id_fkey" FOREIGN KEY ("partner_bank_account_id") REFERENCES "PartnerBankAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


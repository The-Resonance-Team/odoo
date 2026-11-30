-- Slice S10, addon `l10n_tr`: tax office.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "L10nTrTaxOffice" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" INTEGER,
    "name" JSONB,
    "state_id" BIGINT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "L10nTrTaxOffice_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nTr" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_tr_default_sales_return_account_id" BIGINT,

    CONSTRAINT "AccountJournalL10nTr_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nTr" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_tr_default_sales_return_account_id" JSONB,

    CONSTRAINT "ProductTemplateL10nTr_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nTr" (
    "partner_id" BIGINT NOT NULL,
    "l10n_tr_tax_office_id" BIGINT,

    CONSTRAINT "PartnerL10nTr_pkey" PRIMARY KEY ("partner_id")
);


-- CreateIndex
CREATE INDEX "L10nTrTaxOffice_state_id_idx" ON "L10nTrTaxOffice"("state_id");


-- CreateIndex
CREATE INDEX "AccountJournalL10nTr_l10n_tr_default_sales_return_account_i_idx" ON "AccountJournalL10nTr"("l10n_tr_default_sales_return_account_id");


-- CreateIndex
CREATE INDEX "PartnerL10nTr_l10n_tr_tax_office_id_idx" ON "PartnerL10nTr"("l10n_tr_tax_office_id");


-- AddForeignKey
ALTER TABLE "L10nTrTaxOffice" ADD CONSTRAINT "L10nTrTaxOffice_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nTr" ADD CONSTRAINT "AccountJournalL10nTr_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nTr" ADD CONSTRAINT "AccountJournalL10nTr_l10n_tr_default_sales_return_account__fkey" FOREIGN KEY ("l10n_tr_default_sales_return_account_id") REFERENCES "AccountAccount"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nTr" ADD CONSTRAINT "ProductTemplateL10nTr_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nTr" ADD CONSTRAINT "PartnerL10nTr_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nTr" ADD CONSTRAINT "PartnerL10nTr_l10n_tr_tax_office_id_fkey" FOREIGN KEY ("l10n_tr_tax_office_id") REFERENCES "L10nTrTaxOffice"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "L10nTrTaxOffice" ADD CONSTRAINT "L10nTrTaxOffice_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');

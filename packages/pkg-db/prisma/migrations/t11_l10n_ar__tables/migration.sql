-- Slice S23, addon `l10n_ar`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "l10n_ar_afip_responsibility_type" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ar_afip_responsibility_type_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_ar_arca_activity" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ar_arca_activity_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountJournalL10nAr" (
    "account_journal_id" BIGINT NOT NULL,
    "l10n_ar_afip_pos_number" INTEGER,
    "l10n_ar_afip_pos_partner_id" BIGINT,
    "l10n_ar_afip_pos_system" TEXT,
    "l10n_ar_is_pos" BOOLEAN,

    CONSTRAINT "AccountJournalL10nAr_pkey" PRIMARY KEY ("account_journal_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nAr" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_ar_afip_responsibility_type_id" BIGINT,
    "l10n_ar_afip_service_end" DATE,
    "l10n_ar_afip_service_start" DATE,

    CONSTRAINT "AccountMoveL10nAr_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountAccountL10nAr" (
    "account_account_id" BIGINT NOT NULL,
    "l10n_ar_arca_activity_id" BIGINT,

    CONSTRAINT "AccountAccountL10nAr_pkey" PRIMARY KEY ("account_account_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nAr" (
    "company_id" BIGINT NOT NULL,
    "l10n_ar_afip_start_date" DATE,
    "l10n_ar_arca_activity_id" BIGINT,

    CONSTRAINT "CompanyL10nAr_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "CountryL10nAr" (
    "country_id" BIGINT NOT NULL,
    "l10n_ar_afip_code" TEXT,
    "l10n_ar_legal_entity_vat" TEXT,
    "l10n_ar_natural_vat" TEXT,
    "l10n_ar_other_vat" TEXT,

    CONSTRAINT "CountryL10nAr_pkey" PRIMARY KEY ("country_id")
);


-- CreateTable
CREATE TABLE "CurrencyL10nAr" (
    "currency_id" BIGINT NOT NULL,
    "l10n_ar_afip_code" TEXT,

    CONSTRAINT "CurrencyL10nAr_pkey" PRIMARY KEY ("currency_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nAr" (
    "partner_id" BIGINT NOT NULL,
    "l10n_ar_afip_code" TEXT,
    "l10n_ar_afip_id_value" TEXT,
    "l10n_ar_afip_responsibility_type_id" BIGINT,
    "l10n_ar_gross_income_number" TEXT,
    "l10n_ar_gross_income_type" TEXT,

    CONSTRAINT "PartnerL10nAr_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureL10nAr" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "l10n_ar_afip_code" TEXT,

    CONSTRAINT "UnitOfMeasureL10nAr_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateTable
CREATE TABLE "L10nLatamDocumentTypeL10nAr" (
    "l10n_latam_document_type_id" BIGINT NOT NULL,
    "l10n_ar_letter" TEXT,
    "purchase_aliquots" TEXT,

    CONSTRAINT "L10nLatamDocumentTypeL10nAr_pkey" PRIMARY KEY ("l10n_latam_document_type_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "l10n_ar_afip_responsibility_type__name_uniq" ON "l10n_ar_afip_responsibility_type"("name");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_ar_afip_responsibility_type__code_uniq" ON "l10n_ar_afip_responsibility_type"("code");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_ar_arca_activity__code_unique" ON "l10n_ar_arca_activity"("code");


-- CreateIndex
CREATE INDEX "AccountJournalL10nAr_l10n_ar_afip_pos_partner_id_idx" ON "AccountJournalL10nAr"("l10n_ar_afip_pos_partner_id");


-- CreateIndex
CREATE INDEX "AccountMoveL10nAr_l10n_ar_afip_responsibility_type_id_idx" ON "AccountMoveL10nAr"("l10n_ar_afip_responsibility_type_id");


-- CreateIndex
CREATE INDEX "AccountAccountL10nAr_l10n_ar_arca_activity_id_idx" ON "AccountAccountL10nAr"("l10n_ar_arca_activity_id");


-- CreateIndex
CREATE INDEX "CompanyL10nAr_l10n_ar_arca_activity_id_idx" ON "CompanyL10nAr"("l10n_ar_arca_activity_id");


-- CreateIndex
CREATE INDEX "PartnerL10nAr_l10n_ar_afip_responsibility_type_id_idx" ON "PartnerL10nAr"("l10n_ar_afip_responsibility_type_id");


-- AddForeignKey
ALTER TABLE "AccountJournalL10nAr" ADD CONSTRAINT "AccountJournalL10nAr_account_journal_id_fkey" FOREIGN KEY ("account_journal_id") REFERENCES "AccountJournal"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountJournalL10nAr" ADD CONSTRAINT "AccountJournalL10nAr_l10n_ar_afip_pos_partner_id_fkey" FOREIGN KEY ("l10n_ar_afip_pos_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nAr" ADD CONSTRAINT "AccountMoveL10nAr_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nAr" ADD CONSTRAINT "AccountMoveL10nAr_l10n_ar_afip_responsibility_type_id_fkey" FOREIGN KEY ("l10n_ar_afip_responsibility_type_id") REFERENCES "l10n_ar_afip_responsibility_type"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccountL10nAr" ADD CONSTRAINT "AccountAccountL10nAr_account_account_id_fkey" FOREIGN KEY ("account_account_id") REFERENCES "AccountAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountAccountL10nAr" ADD CONSTRAINT "AccountAccountL10nAr_l10n_ar_arca_activity_id_fkey" FOREIGN KEY ("l10n_ar_arca_activity_id") REFERENCES "l10n_ar_arca_activity"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nAr" ADD CONSTRAINT "CompanyL10nAr_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nAr" ADD CONSTRAINT "CompanyL10nAr_l10n_ar_arca_activity_id_fkey" FOREIGN KEY ("l10n_ar_arca_activity_id") REFERENCES "l10n_ar_arca_activity"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CountryL10nAr" ADD CONSTRAINT "CountryL10nAr_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CurrencyL10nAr" ADD CONSTRAINT "CurrencyL10nAr_currency_id_fkey" FOREIGN KEY ("currency_id") REFERENCES "Currency"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nAr" ADD CONSTRAINT "PartnerL10nAr_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nAr" ADD CONSTRAINT "PartnerL10nAr_l10n_ar_afip_responsibility_type_id_fkey" FOREIGN KEY ("l10n_ar_afip_responsibility_type_id") REFERENCES "l10n_ar_afip_responsibility_type"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureL10nAr" ADD CONSTRAINT "UnitOfMeasureL10nAr_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "L10nLatamDocumentTypeL10nAr" ADD CONSTRAINT "L10nLatamDocumentTypeL10nAr_l10n_latam_document_type_id_fkey" FOREIGN KEY ("l10n_latam_document_type_id") REFERENCES "l10n_latam_document_type"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PartnerL10nAr" ADD CONSTRAINT "PartnerL10nAr_l10n_ar_gross_income_type_check" CHECK ("l10n_ar_gross_income_type" IS NULL OR "l10n_ar_gross_income_type" IN ('multilateral', 'local', 'exempt'));
ALTER TABLE "L10nLatamDocumentTypeL10nAr" ADD CONSTRAINT "L10nLatamDocumentTypeL10nAr_purchase_aliquots_check" CHECK ("purchase_aliquots" IS NULL OR "purchase_aliquots" IN ('not_zero', 'zero'));
ALTER TABLE "l10n_ar_arca_activity" ADD CONSTRAINT "l10n_ar_arca_activity__code_length" CHECK (LENGTH(code) <= 6);

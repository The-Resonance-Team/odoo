-- Slice S24, addon `l10n_ae_ubl_pint`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_ae_transaction_type" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ae_transaction_type_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "account_move_l10n_ae_transaction_type_rel" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_ae_transaction_type_id" BIGINT NOT NULL,

    CONSTRAINT "account_move_l10n_ae_transaction_type_rel_pkey" PRIMARY KEY ("account_move_id","l10n_ae_transaction_type_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nAeUblPint" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_ae_beneficiary_id" TEXT,
    "l10n_ae_credit_note_reason" TEXT,
    "l10n_ae_invoice_type" TEXT,
    "l10n_ae_principal_id" TEXT,
    "l10n_ae_uuid" TEXT,

    CONSTRAINT "AccountMoveL10nAeUblPint_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineL10nAeUblPint" (
    "account_move_line_id" BIGINT NOT NULL,
    "l10n_ae_goods_service_type" TEXT,
    "l10n_ae_hs_code" TEXT,
    "l10n_ae_item_type" TEXT,
    "l10n_ae_service_accounting_code" TEXT,

    CONSTRAINT "AccountMoveLineL10nAeUblPint_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "AccountPaymentTermL10nAeUblPint" (
    "account_payment_term_id" BIGINT NOT NULL,
    "l10n_ae_billing_frequency" TEXT,

    CONSTRAINT "AccountPaymentTermL10nAeUblPint_pkey" PRIMARY KEY ("account_payment_term_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nAeUblPint" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_ae_goods_service_type" TEXT,
    "l10n_ae_hs_code" TEXT,
    "l10n_ae_is_good_and_service" BOOLEAN,
    "l10n_ae_service_accounting_code" TEXT,

    CONSTRAINT "ProductTemplateL10nAeUblPint_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nAeUblPint" (
    "partner_id" BIGINT NOT NULL,
    "l10n_ae_authority_name" TEXT,
    "l10n_ae_passport_issuing_country_id" BIGINT,
    "l10n_ae_registration_identifier" TEXT,
    "l10n_ae_registration_identifier_type" TEXT,

    CONSTRAINT "PartnerL10nAeUblPint_pkey" PRIMARY KEY ("partner_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "l10n_ae_transaction_type__code_uniq" ON "l10n_ae_transaction_type"("code");


-- CreateIndex
CREATE INDEX "account_move_l10n_ae_transaction_type_rel_l10n_ae_transacti_idx" ON "account_move_l10n_ae_transaction_type_rel"("l10n_ae_transaction_type_id", "account_move_id");


-- CreateIndex
CREATE INDEX "PartnerL10nAeUblPint_l10n_ae_passport_issuing_country_id_idx" ON "PartnerL10nAeUblPint"("l10n_ae_passport_issuing_country_id");


-- AddForeignKey
ALTER TABLE "account_move_l10n_ae_transaction_type_rel" ADD CONSTRAINT "account_move_l10n_ae_transaction_type_rel_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "account_move_l10n_ae_transaction_type_rel" ADD CONSTRAINT "account_move_l10n_ae_transaction_type_rel_l10n_ae_tra_3f2d2ef5d" FOREIGN KEY ("l10n_ae_transaction_type_id") REFERENCES "l10n_ae_transaction_type"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nAeUblPint" ADD CONSTRAINT "AccountMoveL10nAeUblPint_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nAeUblPint" ADD CONSTRAINT "AccountMoveLineL10nAeUblPint_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountPaymentTermL10nAeUblPint" ADD CONSTRAINT "AccountPaymentTermL10nAeUblPint_account_payment_term_id_fkey" FOREIGN KEY ("account_payment_term_id") REFERENCES "AccountPaymentTerm"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nAeUblPint" ADD CONSTRAINT "ProductTemplateL10nAeUblPint_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nAeUblPint" ADD CONSTRAINT "PartnerL10nAeUblPint_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nAeUblPint" ADD CONSTRAINT "PartnerL10nAeUblPint_l10n_ae_passport_issuing_country_id_fkey" FOREIGN KEY ("l10n_ae_passport_issuing_country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "l10n_ae_transaction_type" ADD CONSTRAINT "l10n_ae_transaction_type_code_check" CHECK ("code" IS NULL OR "code" IN ('10000000', '01000000', '00100000', '00010000', '00001000', '00000100', '00000010', '00000001'));
ALTER TABLE "l10n_ae_transaction_type" ADD CONSTRAINT "l10n_ae_transaction_type_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');
ALTER TABLE "AccountMoveL10nAeUblPint" ADD CONSTRAINT "AccountMoveL10nAeUblPint_l10n_ae_invoice_type_check" CHECK ("l10n_ae_invoice_type" IS NULL OR "l10n_ae_invoice_type" IN ('simplified', 'tax', 'commercial'));
ALTER TABLE "AccountMoveLineL10nAeUblPint" ADD CONSTRAINT "AccountMoveLineL10nAeUblPint_l10n_ae_item_type_check" CHECK ("l10n_ae_item_type" IS NULL OR "l10n_ae_item_type" IN ('G', 'S', 'B'));
ALTER TABLE "AccountPaymentTermL10nAeUblPint" ADD CONSTRAINT "AccountPaymentTermL10nAeUblPint_l10n_ae_billing_frequency_check" CHECK ("l10n_ae_billing_frequency" IS NULL OR "l10n_ae_billing_frequency" IN ('DLY', 'WKY', 'Q15', 'MTH', 'Q45', 'Q60', 'QTR', 'YRL', 'HYR', 'OTH'));
ALTER TABLE "PartnerL10nAeUblPint" ADD CONSTRAINT "PartnerL10nAeUblPint_l10n_ae_registration_identifier_type_check" CHECK ("l10n_ae_registration_identifier_type" IS NULL OR "l10n_ae_registration_identifier_type" IN ('TL', 'EID', 'PAS', 'CD'));

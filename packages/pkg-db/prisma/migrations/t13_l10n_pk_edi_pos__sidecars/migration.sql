-- Slice S24, addon `l10n_pk_edi_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PosConfigL10nPkEdiPos" (
    "pos_config_id" BIGINT NOT NULL,
    "l10n_pk_edi_pos_charge_service_fee" BOOLEAN,
    "l10n_pk_edi_pos_enabled" BOOLEAN,
    "l10n_pk_edi_pos_identifier" INTEGER,
    "l10n_pk_edi_pos_sandbox" BOOLEAN,
    "l10n_pk_edi_pos_service_fee_product_id" BIGINT,
    "l10n_pk_edi_pos_test_identifier" INTEGER,
    "l10n_pk_edi_pos_token" TEXT,

    CONSTRAINT "PosConfigL10nPkEdiPos_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateTable
CREATE TABLE "ProductTemplateL10nPkEdiPos" (
    "product_template_id" BIGINT NOT NULL,
    "l10n_pk_is_fbr_3rd_schedule" BOOLEAN,

    CONSTRAINT "ProductTemplateL10nPkEdiPos_pkey" PRIMARY KEY ("product_template_id")
);


-- CreateTable
CREATE TABLE "PosOrderL10nPkEdiPos" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_pk_edi_pos_error" TEXT,
    "l10n_pk_edi_pos_invoice_number" TEXT,
    "l10n_pk_edi_pos_qr" TEXT,
    "l10n_pk_edi_pos_state" TEXT,

    CONSTRAINT "PosOrderL10nPkEdiPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosPaymentMethodL10nPkEdiPos" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "l10n_pk_edi_pos_fbr_payment_code" TEXT,

    CONSTRAINT "PosPaymentMethodL10nPkEdiPos_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateIndex
CREATE INDEX "PosConfigL10nPkEdiPos_l10n_pk_edi_pos_service_fee_product_i_idx" ON "PosConfigL10nPkEdiPos"("l10n_pk_edi_pos_service_fee_product_id");


-- AddForeignKey
ALTER TABLE "PosConfigL10nPkEdiPos" ADD CONSTRAINT "PosConfigL10nPkEdiPos_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosConfigL10nPkEdiPos" ADD CONSTRAINT "PosConfigL10nPkEdiPos_l10n_pk_edi_pos_service_fee_product__fkey" FOREIGN KEY ("l10n_pk_edi_pos_service_fee_product_id") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ProductTemplateL10nPkEdiPos" ADD CONSTRAINT "ProductTemplateL10nPkEdiPos_product_template_id_fkey" FOREIGN KEY ("product_template_id") REFERENCES "ProductTemplate"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderL10nPkEdiPos" ADD CONSTRAINT "PosOrderL10nPkEdiPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodL10nPkEdiPos" ADD CONSTRAINT "PosPaymentMethodL10nPkEdiPos_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosOrderL10nPkEdiPos" ADD CONSTRAINT "PosOrderL10nPkEdiPos_l10n_pk_edi_pos_state_check" CHECK ("l10n_pk_edi_pos_state" IS NULL OR "l10n_pk_edi_pos_state" IN ('to_send', 'successful', 'unsuccessful', 'successful_demo'));
ALTER TABLE "PosPaymentMethodL10nPkEdiPos" ADD CONSTRAINT "PosPaymentMethodL10nPkEdiPos_l10n_pk_edi_pos_fbr_payme_8e79c111" CHECK ("l10n_pk_edi_pos_fbr_payment_code" IS NULL OR "l10n_pk_edi_pos_fbr_payment_code" IN ('1', '2', '6'));

-- Slice S24, addon `l10n_eg_edi_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PosConfigL10nEgEdiPos" (
    "pos_config_id" BIGINT NOT NULL,
    "l10n_eg_edi_pos_access_token" TEXT,
    "l10n_eg_edi_pos_client_id" TEXT,
    "l10n_eg_edi_pos_client_secret" TEXT,
    "l10n_eg_edi_pos_enable" BOOLEAN,
    "l10n_eg_edi_pos_last_uuid" TEXT,
    "l10n_eg_edi_pos_preprod" BOOLEAN,
    "l10n_eg_edi_pos_serial_number" TEXT,
    "l10n_eg_edi_pos_token_expiry" TIMESTAMPTZ(6),

    CONSTRAINT "PosConfigL10nEgEdiPos_pkey" PRIMARY KEY ("pos_config_id")
);


-- CreateTable
CREATE TABLE "PosOrderL10nEgEdiPos" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_eg_edi_pos_error" TEXT,
    "l10n_eg_edi_pos_qr" TEXT,
    "l10n_eg_edi_pos_state" TEXT,
    "l10n_eg_edi_pos_submission_uuid" TEXT,
    "l10n_eg_edi_pos_uuid" TEXT,

    CONSTRAINT "PosOrderL10nEgEdiPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- CreateTable
CREATE TABLE "PosPaymentMethodL10nEgEdiPos" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "l10n_eg_edi_pos_payment_code" TEXT,

    CONSTRAINT "PosPaymentMethodL10nEgEdiPos_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- AddForeignKey
ALTER TABLE "PosConfigL10nEgEdiPos" ADD CONSTRAINT "PosConfigL10nEgEdiPos_pos_config_id_fkey" FOREIGN KEY ("pos_config_id") REFERENCES "PosConfig"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosOrderL10nEgEdiPos" ADD CONSTRAINT "PosOrderL10nEgEdiPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentMethodL10nEgEdiPos" ADD CONSTRAINT "PosPaymentMethodL10nEgEdiPos_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosOrderL10nEgEdiPos" ADD CONSTRAINT "PosOrderL10nEgEdiPos_l10n_eg_edi_pos_state_check" CHECK ("l10n_eg_edi_pos_state" IS NULL OR "l10n_eg_edi_pos_state" IN ('to_send', 'sent', 'sent_test', 'error', 'error_test', 'rejected', 'rejected_test'));
ALTER TABLE "PosPaymentMethodL10nEgEdiPos" ADD CONSTRAINT "PosPaymentMethodL10nEgEdiPos_l10n_eg_edi_pos_payment_code_check" CHECK ("l10n_eg_edi_pos_payment_code" IS NULL OR "l10n_eg_edi_pos_payment_code" IN ('C', 'V', 'P', 'CC', 'VC', 'VO', 'PR', 'GC', 'O'));

-- Slice S24, addon `l10n_tw_edi_ecpay`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "AccountMoveL10nTwEdiEcpay" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_tw_edi_allowance_notify_way" TEXT,
    "l10n_tw_edi_carrier_number" TEXT,
    "l10n_tw_edi_carrier_number_2" TEXT,
    "l10n_tw_edi_carrier_type" TEXT,
    "l10n_tw_edi_clearance_mark" TEXT,
    "l10n_tw_edi_ecpay_invoice_id" TEXT,
    "l10n_tw_edi_invalidate_reason" TEXT,
    "l10n_tw_edi_invoice_create_date" TIMESTAMPTZ(6),
    "l10n_tw_edi_invoice_type" TEXT,
    "l10n_tw_edi_is_print" BOOLEAN,
    "l10n_tw_edi_love_code" TEXT,
    "l10n_tw_edi_refund_agreement_type" TEXT,
    "l10n_tw_edi_refund_invoice_number" TEXT,
    "l10n_tw_edi_refund_state" TEXT,
    "l10n_tw_edi_related_number" TEXT,
    "l10n_tw_edi_state" TEXT,
    "l10n_tw_edi_zero_tax_rate_reason" TEXT,

    CONSTRAINT "AccountMoveL10nTwEdiEcpay_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "AccountMoveLineL10nTwEdiEcpay" (
    "account_move_line_id" BIGINT NOT NULL,
    "l10n_tw_edi_ecpay_item_sequence" INTEGER,

    CONSTRAINT "AccountMoveLineL10nTwEdiEcpay_pkey" PRIMARY KEY ("account_move_line_id")
);


-- CreateTable
CREATE TABLE "CompanyL10nTwEdiEcpay" (
    "company_id" BIGINT NOT NULL,
    "l10n_tw_edi_ecpay_hashIV" TEXT,
    "l10n_tw_edi_ecpay_hashkey" TEXT,
    "l10n_tw_edi_ecpay_merchant_id" TEXT,
    "l10n_tw_edi_ecpay_staging_mode" BOOLEAN,

    CONSTRAINT "CompanyL10nTwEdiEcpay_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveL10nTwEdiEcpay_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveLineL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveLineL10nTwEdiEcpay_account_move_line_id_fkey" FOREIGN KEY ("account_move_line_id") REFERENCES "AccountMoveLine"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nTwEdiEcpay" ADD CONSTRAINT "CompanyL10nTwEdiEcpay_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveL10nTwEdiEcpay_l10n_tw_edi_allowance_notify_0b8827ed" CHECK ("l10n_tw_edi_allowance_notify_way" IS NULL OR "l10n_tw_edi_allowance_notify_way" IN ('email', 'phone'));
ALTER TABLE "AccountMoveL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveL10nTwEdiEcpay_l10n_tw_edi_carrier_type_check" CHECK ("l10n_tw_edi_carrier_type" IS NULL OR "l10n_tw_edi_carrier_type" IN ('1', '2', '3', '4', '5'));
ALTER TABLE "AccountMoveL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveL10nTwEdiEcpay_l10n_tw_edi_clearance_mark_check" CHECK ("l10n_tw_edi_clearance_mark" IS NULL OR "l10n_tw_edi_clearance_mark" IN ('1', '2'));
ALTER TABLE "AccountMoveL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveL10nTwEdiEcpay_l10n_tw_edi_invoice_type_check" CHECK ("l10n_tw_edi_invoice_type" IS NULL OR "l10n_tw_edi_invoice_type" IN ('07', '08'));
ALTER TABLE "AccountMoveL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveL10nTwEdiEcpay_l10n_tw_edi_refund_agreement_aad7bb3b" CHECK ("l10n_tw_edi_refund_agreement_type" IS NULL OR "l10n_tw_edi_refund_agreement_type" IN ('offline', 'online'));
ALTER TABLE "AccountMoveL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveL10nTwEdiEcpay_l10n_tw_edi_refund_state_check" CHECK ("l10n_tw_edi_refund_state" IS NULL OR "l10n_tw_edi_refund_state" IN ('to_be_agreed', 'agreed', 'disagreed'));
ALTER TABLE "AccountMoveL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveL10nTwEdiEcpay_l10n_tw_edi_state_check" CHECK ("l10n_tw_edi_state" IS NULL OR "l10n_tw_edi_state" IN ('invoiced', 'valid', 'invalid'));
ALTER TABLE "AccountMoveL10nTwEdiEcpay" ADD CONSTRAINT "AccountMoveL10nTwEdiEcpay_l10n_tw_edi_zero_tax_rate_re_7f3c1836" CHECK ("l10n_tw_edi_zero_tax_rate_reason" IS NULL OR "l10n_tw_edi_zero_tax_rate_reason" IN ('71', '72', '73', '74', '75', '76', '77', '78', '79'));

-- Slice S24, addon `l10n_tw_edi_ecpay_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PosOrderL10nTwEdiEcpayPos" (
    "pos_order_id" BIGINT NOT NULL,
    "ecpay_error" BOOLEAN,
    "iis_create_date" TIMESTAMPTZ(6),
    "iis_number" TEXT,
    "iis_random_number" TEXT,
    "iis_tax_amount" DOUBLE PRECISION,
    "invoice_month" TEXT,
    "l10n_tw_edi_carrier_number" TEXT,
    "l10n_tw_edi_carrier_number_2" TEXT,
    "l10n_tw_edi_carrier_type" TEXT,
    "l10n_tw_edi_ecpay_seller_identifier" TEXT,
    "l10n_tw_edi_invoice_amount" DOUBLE PRECISION,
    "l10n_tw_edi_is_print" BOOLEAN,
    "l10n_tw_edi_love_code" TEXT,
    "pos_barcode" TEXT,
    "qrcode_left" TEXT,
    "qrcode_right" TEXT,

    CONSTRAINT "PosOrderL10nTwEdiEcpayPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- AddForeignKey
ALTER TABLE "PosOrderL10nTwEdiEcpayPos" ADD CONSTRAINT "PosOrderL10nTwEdiEcpayPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosOrderL10nTwEdiEcpayPos" ADD CONSTRAINT "PosOrderL10nTwEdiEcpayPos_l10n_tw_edi_carrier_type_check" CHECK ("l10n_tw_edi_carrier_type" IS NULL OR "l10n_tw_edi_carrier_type" IN ('1', '2', '3', '4', '5'));

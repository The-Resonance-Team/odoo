-- Slice S18, addon `pos_safaricom`: mpesa.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "transaction_lipa_na_mpesa" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "amount" INTEGER,
    "name" TEXT,
    "number" TEXT,
    "received_at" TIMESTAMPTZ(6),
    "trans_id" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "transaction_lipa_na_mpesa_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "PosPaymentMethodPosSafaricom" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "business_short_code" TEXT,
    "consumer_key" TEXT,
    "consumer_secret" TEXT,
    "passkey" TEXT,
    "safaricom_identifier_type" TEXT,
    "safaricom_paybill_number" TEXT,
    "safaricom_payment_type" TEXT,
    "safaricom_test_mode" BOOLEAN,
    "safaricom_till_number" TEXT,

    CONSTRAINT "PosPaymentMethodPosSafaricom_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateTable
CREATE TABLE "PosPaymentPosSafaricom" (
    "pos_payment_id" BIGINT NOT NULL,
    "safaricom_transaction_id" TEXT,

    CONSTRAINT "PosPaymentPosSafaricom_pkey" PRIMARY KEY ("pos_payment_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosSafaricom" ADD CONSTRAINT "PosPaymentMethodPosSafaricom_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosSafaricom" ADD CONSTRAINT "PosPaymentPosSafaricom_pos_payment_id_fkey" FOREIGN KEY ("pos_payment_id") REFERENCES "PosPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosPaymentMethodPosSafaricom" ADD CONSTRAINT "PosPaymentMethodPosSafaricom_safaricom_identifier_type_check" CHECK ("safaricom_identifier_type" IS NULL OR "safaricom_identifier_type" IN ('paybill', 'till'));
ALTER TABLE "PosPaymentMethodPosSafaricom" ADD CONSTRAINT "PosPaymentMethodPosSafaricom_safaricom_payment_type_check" CHECK ("safaricom_payment_type" IS NULL OR "safaricom_payment_type" IN ('mpesa_express', 'lipa_na_mpesa'));

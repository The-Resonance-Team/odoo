-- Slice S18, addon `pos_bancontact_pay`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosBancontactPay" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "bancontact_api_key" TEXT,
    "bancontact_ppid" TEXT,
    "bancontact_test_mode" BOOLEAN,
    "bancontact_usage" TEXT NOT NULL,

    CONSTRAINT "PosPaymentMethodPosBancontactPay_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateTable
CREATE TABLE "PosPaymentPosBancontactPay" (
    "pos_payment_id" BIGINT NOT NULL,
    "bancontact_id" TEXT,

    CONSTRAINT "PosPaymentPosBancontactPay_pkey" PRIMARY KEY ("pos_payment_id")
);


-- CreateIndex
CREATE INDEX "PosPaymentPosBancontactPay_bancontact_id_idx" ON "PosPaymentPosBancontactPay"("bancontact_id");


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosBancontactPay" ADD CONSTRAINT "PosPaymentMethodPosBancontactPay_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosBancontactPay" ADD CONSTRAINT "PosPaymentPosBancontactPay_pos_payment_id_fkey" FOREIGN KEY ("pos_payment_id") REFERENCES "PosPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosPaymentMethodPosBancontactPay" ADD CONSTRAINT "PosPaymentMethodPosBancontactPay_bancontact_usage_check" CHECK ("bancontact_usage" IS NULL OR "bancontact_usage" IN ('display', 'sticker'));

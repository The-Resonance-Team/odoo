-- Slice S18, addon `pos_razorpay`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosRazorpay" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "razorpay_allowed_payment_modes" TEXT,
    "razorpay_api_key" TEXT,
    "razorpay_test_mode" BOOLEAN,
    "razorpay_tid" TEXT,
    "razorpay_username" TEXT,

    CONSTRAINT "PosPaymentMethodPosRazorpay_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- CreateTable
CREATE TABLE "PosPaymentPosRazorpay" (
    "pos_payment_id" BIGINT NOT NULL,
    "razorpay_p2p_request_id" TEXT,
    "razorpay_reverse_ref_no" TEXT,

    CONSTRAINT "PosPaymentPosRazorpay_pkey" PRIMARY KEY ("pos_payment_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosRazorpay" ADD CONSTRAINT "PosPaymentMethodPosRazorpay_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PosPaymentPosRazorpay" ADD CONSTRAINT "PosPaymentPosRazorpay_pos_payment_id_fkey" FOREIGN KEY ("pos_payment_id") REFERENCES "PosPayment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "PosPaymentMethodPosRazorpay" ADD CONSTRAINT "PosPaymentMethodPosRazorpay_razorpay_allowed_payment_modes_check" CHECK ("razorpay_allowed_payment_modes" IS NULL OR "razorpay_allowed_payment_modes" IN ('all', 'card', 'upi', 'bharatqr'));

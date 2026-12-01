-- Slice S18, addon `pos_mercado_pago`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S18".

-- CreateTable
CREATE TABLE "PosPaymentMethodPosMercadoPago" (
    "pos_payment_method_id" BIGINT NOT NULL,
    "mp_bearer_token" TEXT,
    "mp_id_point_smart" TEXT,
    "mp_id_point_smart_complet" TEXT,
    "mp_webhook_secret_key" TEXT,

    CONSTRAINT "PosPaymentMethodPosMercadoPago_pkey" PRIMARY KEY ("pos_payment_method_id")
);


-- AddForeignKey
ALTER TABLE "PosPaymentMethodPosMercadoPago" ADD CONSTRAINT "PosPaymentMethodPosMercadoPago_pos_payment_method_id_fkey" FOREIGN KEY ("pos_payment_method_id") REFERENCES "PosPaymentMethod"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


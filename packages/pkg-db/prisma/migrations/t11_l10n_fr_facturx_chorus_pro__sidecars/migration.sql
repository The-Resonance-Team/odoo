-- Slice S22, addon `l10n_fr_facturx_chorus_pro`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "AccountMoveL10nFrFacturxChorusPro" (
    "account_move_id" BIGINT NOT NULL,
    "buyer_reference" TEXT,
    "contract_reference" TEXT,
    "purchase_order_reference" TEXT,

    CONSTRAINT "AccountMoveL10nFrFacturxChorusPro_pkey" PRIMARY KEY ("account_move_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nFrFacturxChorusPro" ADD CONSTRAINT "AccountMoveL10nFrFacturxChorusPro_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


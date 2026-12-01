-- Slice S24, addon `l10n_sa_pos`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PosOrderL10nSaPos" (
    "pos_order_id" BIGINT NOT NULL,
    "l10n_sa_reason" TEXT,

    CONSTRAINT "PosOrderL10nSaPos_pkey" PRIMARY KEY ("pos_order_id")
);


-- AddForeignKey
ALTER TABLE "PosOrderL10nSaPos" ADD CONSTRAINT "PosOrderL10nSaPos_pos_order_id_fkey" FOREIGN KEY ("pos_order_id") REFERENCES "PosOrder"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


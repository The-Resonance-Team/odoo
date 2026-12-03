-- Slice S21, addon `l10n_vn`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S21".

-- CreateTable
CREATE TABLE "AccountMoveL10nVn" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_vn_e_invoice_number" TEXT,

    CONSTRAINT "AccountMoveL10nVn_pkey" PRIMARY KEY ("account_move_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nVn" ADD CONSTRAINT "AccountMoveL10nVn_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


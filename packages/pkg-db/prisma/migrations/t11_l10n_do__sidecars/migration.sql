-- Slice S23, addon `l10n_do`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S23".

-- CreateTable
CREATE TABLE "AccountMoveL10nDo" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_do_payment_type" TEXT,
    "l10n_do_purchase_type" TEXT,

    CONSTRAINT "AccountMoveL10nDo_pkey" PRIMARY KEY ("account_move_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nDo" ADD CONSTRAINT "AccountMoveL10nDo_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nDo" ADD CONSTRAINT "AccountMoveL10nDo_l10n_do_payment_type_check" CHECK ("l10n_do_payment_type" IS NULL OR "l10n_do_payment_type" IN ('1', '2', '3', '4', '5', '6', '7'));
ALTER TABLE "AccountMoveL10nDo" ADD CONSTRAINT "AccountMoveL10nDo_l10n_do_purchase_type_check" CHECK ("l10n_do_purchase_type" IS NULL OR "l10n_do_purchase_type" IN ('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'));

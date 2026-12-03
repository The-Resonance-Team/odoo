-- Slice S24, addon `l10n_sa`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "AccountMoveL10nSa" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_sa_invoice_type" TEXT,

    CONSTRAINT "AccountMoveL10nSa_pkey" PRIMARY KEY ("account_move_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nSa" ADD CONSTRAINT "AccountMoveL10nSa_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountMoveL10nSa" ADD CONSTRAINT "AccountMoveL10nSa_l10n_sa_invoice_type_check" CHECK ("l10n_sa_invoice_type" IS NULL OR "l10n_sa_invoice_type" IN ('tax', 'simplified'));

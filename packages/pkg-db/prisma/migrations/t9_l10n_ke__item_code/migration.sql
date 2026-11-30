-- Slice S10, addon `l10n_ke`: item code.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "L10nKeItemCode" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "tax_rate" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "L10nKeItemCode_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nKe" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_ke_wh_certificate_date" DATE,
    "l10n_ke_wh_certificate_number" TEXT,

    CONSTRAINT "AccountMoveL10nKe_pkey" PRIMARY KEY ("account_move_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nKe" ADD CONSTRAINT "AccountMoveL10nKe_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "L10nKeItemCode" ADD CONSTRAINT "L10nKeItemCode_tax_rate_check" CHECK ("tax_rate" IS NULL OR "tax_rate" IN ('C', 'E', 'B', 'A', 'D'));

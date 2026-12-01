-- Slice S10, addon `l10n_rs`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "AccountMoveL10nRs" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_rs_turnover_date" DATE,

    CONSTRAINT "AccountMoveL10nRs_pkey" PRIMARY KEY ("account_move_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nRs" ADD CONSTRAINT "AccountMoveL10nRs_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


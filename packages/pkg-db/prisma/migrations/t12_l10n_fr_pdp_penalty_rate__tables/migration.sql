-- Slice S22, addon `l10n_fr_pdp_penalty_rate`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_fr_pdp_late_payment_penalty_rate" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "period_start" DATE NOT NULL,
    "rate" DECIMAL NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_fr_pdp_late_payment_penalty_rate_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nFrPdpPenaltyRate" (
    "company_id" BIGINT NOT NULL,
    "l10n_fr_pdp_late_payment_penalties_automatic" BOOLEAN,
    "l10n_fr_pdp_manual_late_payment_penalties_rate" DECIMAL,

    CONSTRAINT "CompanyL10nFrPdpPenaltyRate_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nFrPdpPenaltyRate" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_fr_pdp_late_payment_penalties_rate" DECIMAL,

    CONSTRAINT "AccountMoveL10nFrPdpPenaltyRate_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "l10n_fr_pdp_late_payment_penalty_rate__period_start_unique" ON "l10n_fr_pdp_late_payment_penalty_rate"("period_start");


-- AddForeignKey
ALTER TABLE "CompanyL10nFrPdpPenaltyRate" ADD CONSTRAINT "CompanyL10nFrPdpPenaltyRate_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nFrPdpPenaltyRate" ADD CONSTRAINT "AccountMoveL10nFrPdpPenaltyRate_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


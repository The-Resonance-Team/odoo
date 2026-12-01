-- Slice S10, addon `l10n_kr`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "AccountMoveL10nKr" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_kr_edocument_number" TEXT,
    "l10n_kr_issuance_type" TEXT,

    CONSTRAINT "AccountMoveL10nKr_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateTable
CREATE TABLE "PartnerL10nKr" (
    "partner_id" BIGINT NOT NULL,
    "l10n_kr_default_issuance_type" TEXT,

    CONSTRAINT "PartnerL10nKr_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "AccountMoveL10nKr" ADD CONSTRAINT "AccountMoveL10nKr_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerL10nKr" ADD CONSTRAINT "PartnerL10nKr_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- Slice S22, addon `l10n_pl_edi_offline`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "CompanyL10nPlEdiOffline" (
    "company_id" BIGINT NOT NULL,
    "l10n_pl_edi_offline_certificate" BIGINT,
    "l10n_pl_edi_offline_next_send" TIMESTAMPTZ(6),

    CONSTRAINT "CompanyL10nPlEdiOffline_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "AccountMoveL10nPlEdiOffline" (
    "account_move_id" BIGINT NOT NULL,
    "l10n_pl_edi_offline_deadline" DATE,
    "l10n_pl_edi_offline_error" TEXT,
    "l10n_pl_edi_offline_next_attempt" TIMESTAMPTZ(6),
    "l10n_pl_edi_offline_prepared_at" TIMESTAMPTZ(6),
    "l10n_pl_edi_status" TEXT,

    CONSTRAINT "AccountMoveL10nPlEdiOffline_pkey" PRIMARY KEY ("account_move_id")
);


-- CreateIndex
CREATE INDEX "CompanyL10nPlEdiOffline_l10n_pl_edi_offline_certificate_idx" ON "CompanyL10nPlEdiOffline"("l10n_pl_edi_offline_certificate");


-- AddForeignKey
ALTER TABLE "CompanyL10nPlEdiOffline" ADD CONSTRAINT "CompanyL10nPlEdiOffline_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nPlEdiOffline" ADD CONSTRAINT "CompanyL10nPlEdiOffline_l10n_pl_edi_offline_certificate_fkey" FOREIGN KEY ("l10n_pl_edi_offline_certificate") REFERENCES "Certificate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveL10nPlEdiOffline" ADD CONSTRAINT "AccountMoveL10nPlEdiOffline_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


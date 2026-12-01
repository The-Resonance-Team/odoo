-- Slice S22, addon `l10n_pt`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "AccountAccountL10nPt" (
    "account_account_id" BIGINT NOT NULL,
    "l10n_pt_taxonomy_code" INTEGER,

    CONSTRAINT "AccountAccountL10nPt_pkey" PRIMARY KEY ("account_account_id")
);


-- AddForeignKey
ALTER TABLE "AccountAccountL10nPt" ADD CONSTRAINT "AccountAccountL10nPt_account_account_id_fkey" FOREIGN KEY ("account_account_id") REFERENCES "AccountAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


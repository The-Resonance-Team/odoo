-- Slice S10, addon `l10n_din5008`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S10".

-- CreateTable
CREATE TABLE "CompanyL10nDin5008" (
    "company_id" BIGINT NOT NULL,
    "has_position_column" BOOLEAN,

    CONSTRAINT "CompanyL10nDin5008_pkey" PRIMARY KEY ("company_id")
);


-- AddForeignKey
ALTER TABLE "CompanyL10nDin5008" ADD CONSTRAINT "CompanyL10nDin5008_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


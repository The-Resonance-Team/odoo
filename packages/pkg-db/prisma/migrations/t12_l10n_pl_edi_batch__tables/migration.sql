-- Slice S22, addon `l10n_pl_edi_batch`: tables.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "l10n_pl_edi_batch_download" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "content" JSONB,
    "date_from" TIMESTAMPTZ(6) NOT NULL,
    "date_to" TIMESTAMPTZ(6) NOT NULL,
    "name" TEXT NOT NULL,
    "retry_count" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_pl_edi_batch_download_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_pl_edi_batch_part" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "batch_id" BIGINT NOT NULL,
    "download_method" TEXT NOT NULL,
    "download_url" TEXT NOT NULL,
    "part_name" TEXT NOT NULL,
    "part_number" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_pl_edi_batch_part_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "CompanyL10nPlEdiBatch" (
    "company_id" BIGINT NOT NULL,
    "l10n_pl_edi_batch_historic_date" DATE,

    CONSTRAINT "CompanyL10nPlEdiBatch_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "l10n_pl_edi_batch_download_company_id_idx" ON "l10n_pl_edi_batch_download"("company_id");


-- CreateIndex
CREATE INDEX "l10n_pl_edi_batch_part_batch_id_idx" ON "l10n_pl_edi_batch_part"("batch_id");


-- AddForeignKey
ALTER TABLE "l10n_pl_edi_batch_download" ADD CONSTRAINT "l10n_pl_edi_batch_download_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_pl_edi_batch_part" ADD CONSTRAINT "l10n_pl_edi_batch_part_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "l10n_pl_edi_batch_download"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyL10nPlEdiBatch" ADD CONSTRAINT "CompanyL10nPlEdiBatch_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


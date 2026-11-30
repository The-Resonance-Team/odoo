-- CreateTable
CREATE TABLE "RecordSequence" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "implementation" TEXT NOT NULL,
    "active" BOOLEAN,
    "prefix" TEXT,
    "suffix" TEXT,
    "number_next" INTEGER NOT NULL,
    "number_increment" INTEGER NOT NULL,
    "padding" INTEGER NOT NULL,
    "company_id" BIGINT,
    "use_date_range" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "RecordSequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecordSequenceDateRange" (
    "id" BIGSERIAL NOT NULL,
    "sequence_id" BIGINT NOT NULL,
    "date_from" DATE NOT NULL,
    "date_to" DATE NOT NULL,
    "number_next" INTEGER NOT NULL,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "RecordSequenceDateRange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerProductPricelist" (
    "id" BIGSERIAL NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "company_id" BIGINT NOT NULL,
    "pricelist_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "PartnerProductPricelist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecordSequence_company_id_idx" ON "RecordSequence"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "RecordSequenceDateRange_sequence_id_date_from_date_to_key" ON "RecordSequenceDateRange"("sequence_id", "date_from", "date_to");

-- CreateIndex
CREATE INDEX "PartnerProductPricelist_company_id_idx" ON "PartnerProductPricelist"("company_id");

-- CreateIndex
CREATE INDEX "PartnerProductPricelist_pricelist_id_idx" ON "PartnerProductPricelist"("pricelist_id");

-- CreateIndex
CREATE UNIQUE INDEX "PartnerProductPricelist_partner_id_company_id_key" ON "PartnerProductPricelist"("partner_id", "company_id");

-- AddForeignKey
ALTER TABLE "RecordSequence" ADD CONSTRAINT "RecordSequence_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "RecordSequenceDateRange" ADD CONSTRAINT "RecordSequenceDateRange_sequence_id_fkey" FOREIGN KEY ("sequence_id") REFERENCES "RecordSequence"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerProductPricelist" ADD CONSTRAINT "PartnerProductPricelist_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerProductPricelist" ADD CONSTRAINT "PartnerProductPricelist_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerProductPricelist" ADD CONSTRAINT "PartnerProductPricelist_pricelist_id_fkey" FOREIGN KEY ("pricelist_id") REFERENCES "ProductPricelist"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


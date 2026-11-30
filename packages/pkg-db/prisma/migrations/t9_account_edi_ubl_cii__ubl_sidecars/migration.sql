-- Slice S4, addon `account_edi_ubl_cii`: ubl sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "PartnerAccountEdiUblCii" (
    "partner_id" BIGINT NOT NULL,
    "routing_endpoint" TEXT,
    "routing_scheme" TEXT,

    CONSTRAINT "PartnerAccountEdiUblCii_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "UnitOfMeasureAccountEdiUblCii" (
    "unit_of_measure_id" BIGINT NOT NULL,
    "unece_code" TEXT,

    CONSTRAINT "UnitOfMeasureAccountEdiUblCii_pkey" PRIMARY KEY ("unit_of_measure_id")
);


-- CreateTable
CREATE TABLE "AccountMoveAccountEdiUblCii" (
    "account_move_id" BIGINT NOT NULL,
    "has_grouped_lines" BOOLEAN,

    CONSTRAINT "AccountMoveAccountEdiUblCii_pkey" PRIMARY KEY ("account_move_id")
);


-- AddForeignKey
ALTER TABLE "PartnerAccountEdiUblCii" ADD CONSTRAINT "PartnerAccountEdiUblCii_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "UnitOfMeasureAccountEdiUblCii" ADD CONSTRAINT "UnitOfMeasureAccountEdiUblCii_unit_of_measure_id_fkey" FOREIGN KEY ("unit_of_measure_id") REFERENCES "UnitOfMeasure"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountMoveAccountEdiUblCii" ADD CONSTRAINT "AccountMoveAccountEdiUblCii_account_move_id_fkey" FOREIGN KEY ("account_move_id") REFERENCES "AccountMove"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- Slice S24, addon `l10n_tw_edi_ecpay_website_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "PartnerL10nTwEdiEcpayWebsiteSale" (
    "partner_id" BIGINT NOT NULL,
    "l10n_tw_edi_require_paper_format" BOOLEAN,

    CONSTRAINT "PartnerL10nTwEdiEcpayWebsiteSale_pkey" PRIMARY KEY ("partner_id")
);


-- AddForeignKey
ALTER TABLE "PartnerL10nTwEdiEcpayWebsiteSale" ADD CONSTRAINT "PartnerL10nTwEdiEcpayWebsiteSale_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

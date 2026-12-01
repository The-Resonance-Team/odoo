-- Slice S22, addon `l10n_es_website_sale`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S22".

-- CreateTable
CREATE TABLE "WebsiteL10nEsWebsiteSale" (
    "website_id" BIGINT NOT NULL,
    "simplified_invoice_journal_id" BIGINT,

    CONSTRAINT "WebsiteL10nEsWebsiteSale_pkey" PRIMARY KEY ("website_id")
);


-- CreateIndex
CREATE INDEX "WebsiteL10nEsWebsiteSale_simplified_invoice_journal_id_idx" ON "WebsiteL10nEsWebsiteSale"("simplified_invoice_journal_id");


-- AddForeignKey
ALTER TABLE "WebsiteL10nEsWebsiteSale" ADD CONSTRAINT "WebsiteL10nEsWebsiteSale_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteL10nEsWebsiteSale" ADD CONSTRAINT "WebsiteL10nEsWebsiteSale_simplified_invoice_journal_id_fkey" FOREIGN KEY ("simplified_invoice_journal_id") REFERENCES "AccountJournal"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


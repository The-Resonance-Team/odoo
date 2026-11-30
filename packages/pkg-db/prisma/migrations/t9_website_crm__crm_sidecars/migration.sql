-- Slice S8, addon `website_crm`: crm sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "WebsiteWebsiteCrm" (
    "website_id" BIGINT NOT NULL,
    "crm_default_team_id" BIGINT,
    "crm_default_user_id" BIGINT,

    CONSTRAINT "WebsiteWebsiteCrm_pkey" PRIMARY KEY ("website_id")
);


-- CreateTable
CREATE TABLE "CrmLeadWebsiteVisitor" (
    "crm_lead_id" BIGINT NOT NULL,
    "website_visitor_id" BIGINT NOT NULL,

    CONSTRAINT "CrmLeadWebsiteVisitor_pkey" PRIMARY KEY ("crm_lead_id","website_visitor_id")
);


-- CreateIndex
CREATE INDEX "WebsiteWebsiteCrm_crm_default_team_id_idx" ON "WebsiteWebsiteCrm"("crm_default_team_id");


-- CreateIndex
CREATE INDEX "WebsiteWebsiteCrm_crm_default_user_id_idx" ON "WebsiteWebsiteCrm"("crm_default_user_id");


-- CreateIndex
CREATE INDEX "CrmLeadWebsiteVisitor_website_visitor_id_crm_lead_id_idx" ON "CrmLeadWebsiteVisitor"("website_visitor_id", "crm_lead_id");


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteCrm" ADD CONSTRAINT "WebsiteWebsiteCrm_website_id_fkey" FOREIGN KEY ("website_id") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteCrm" ADD CONSTRAINT "WebsiteWebsiteCrm_crm_default_team_id_fkey" FOREIGN KEY ("crm_default_team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WebsiteWebsiteCrm" ADD CONSTRAINT "WebsiteWebsiteCrm_crm_default_user_id_fkey" FOREIGN KEY ("crm_default_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadWebsiteVisitor" ADD CONSTRAINT "CrmLeadWebsiteVisitor_crm_lead_id_fkey" FOREIGN KEY ("crm_lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadWebsiteVisitor" ADD CONSTRAINT "CrmLeadWebsiteVisitor_website_visitor_id_fkey" FOREIGN KEY ("website_visitor_id") REFERENCES "WebsiteVisitor"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


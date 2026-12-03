-- Slice S19, addon `website_crm_partner_assign`: partner assign.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "CrmLeadWebsiteCrmPartnerAssign" (
    "crm_lead_id" BIGINT NOT NULL,
    "date_partner_assign" DATE,
    "partner_assigned_id" BIGINT,
    "partner_latitude" DECIMAL,
    "partner_longitude" DECIMAL,

    CONSTRAINT "CrmLeadWebsiteCrmPartnerAssign_pkey" PRIMARY KEY ("crm_lead_id")
);


-- CreateTable
CREATE TABLE "PartnerWebsiteCrmPartnerAssign" (
    "partner_id" BIGINT NOT NULL,
    "activation" BIGINT,
    "assigned_partner_id" BIGINT,
    "date_partnership" DATE,
    "date_review" DATE,
    "date_review_next" DATE,
    "grade_sequence" INTEGER,
    "implemented_partner_count" INTEGER,
    "partner_weight" INTEGER,

    CONSTRAINT "PartnerWebsiteCrmPartnerAssign_pkey" PRIMARY KEY ("partner_id")
);


-- CreateTable
CREATE TABLE "ResPartnerGradeWebsiteCrmPartnerAssign" (
    "res_partner_grade_id" BIGINT NOT NULL,
    "partner_weight" INTEGER,

    CONSTRAINT "ResPartnerGradeWebsiteCrmPartnerAssign_pkey" PRIMARY KEY ("res_partner_grade_id")
);


-- CreateTable
CREATE TABLE "res_partner_activation" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "name" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "res_partner_activation_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "crm_lead_declined_partner" (
    "lead_id" BIGINT NOT NULL,
    "partner_id" BIGINT NOT NULL,

    CONSTRAINT "crm_lead_declined_partner_pkey" PRIMARY KEY ("lead_id","partner_id")
);


-- CreateIndex
CREATE INDEX "CrmLeadWebsiteCrmPartnerAssign_partner_assigned_id_idx" ON "CrmLeadWebsiteCrmPartnerAssign"("partner_assigned_id");


-- CreateIndex
CREATE INDEX "PartnerWebsiteCrmPartnerAssign_activation_idx" ON "PartnerWebsiteCrmPartnerAssign"("activation");


-- CreateIndex
CREATE INDEX "PartnerWebsiteCrmPartnerAssign_assigned_partner_id_idx" ON "PartnerWebsiteCrmPartnerAssign"("assigned_partner_id");


-- CreateIndex
CREATE INDEX "crm_lead_declined_partner_partner_id_lead_id_idx" ON "crm_lead_declined_partner"("partner_id", "lead_id");


-- AddForeignKey
ALTER TABLE "CrmLeadWebsiteCrmPartnerAssign" ADD CONSTRAINT "CrmLeadWebsiteCrmPartnerAssign_crm_lead_id_fkey" FOREIGN KEY ("crm_lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CrmLeadWebsiteCrmPartnerAssign" ADD CONSTRAINT "CrmLeadWebsiteCrmPartnerAssign_partner_assigned_id_fkey" FOREIGN KEY ("partner_assigned_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerWebsiteCrmPartnerAssign" ADD CONSTRAINT "PartnerWebsiteCrmPartnerAssign_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerWebsiteCrmPartnerAssign" ADD CONSTRAINT "PartnerWebsiteCrmPartnerAssign_activation_fkey" FOREIGN KEY ("activation") REFERENCES "res_partner_activation"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "PartnerWebsiteCrmPartnerAssign" ADD CONSTRAINT "PartnerWebsiteCrmPartnerAssign_assigned_partner_id_fkey" FOREIGN KEY ("assigned_partner_id") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "ResPartnerGradeWebsiteCrmPartnerAssign" ADD CONSTRAINT "ResPartnerGradeWebsiteCrmPartnerAssign_res_partner_grade_i_fkey" FOREIGN KEY ("res_partner_grade_id") REFERENCES "res_partner_grade"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_lead_declined_partner" ADD CONSTRAINT "crm_lead_declined_partner_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "CrmLead"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "crm_lead_declined_partner" ADD CONSTRAINT "crm_lead_declined_partner_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


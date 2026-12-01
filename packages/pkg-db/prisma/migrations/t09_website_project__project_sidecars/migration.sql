-- Slice S8, addon `website_project`: project sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S8".

-- CreateTable
CREATE TABLE "ProjectTaskWebsiteProject" (
    "project_task_id" BIGINT NOT NULL,
    "partner_company_name" TEXT,
    "partner_name" TEXT,

    CONSTRAINT "ProjectTaskWebsiteProject_pkey" PRIMARY KEY ("project_task_id")
);


-- AddForeignKey
ALTER TABLE "ProjectTaskWebsiteProject" ADD CONSTRAINT "ProjectTaskWebsiteProject_project_task_id_fkey" FOREIGN KEY ("project_task_id") REFERENCES "ProjectTask"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

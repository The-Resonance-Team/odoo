-- Slice S19, addon `website_sale_project`: sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "WithdrawalRequestWebsiteSaleProject" (
    "withdrawal_request_id" BIGINT NOT NULL,
    "project_id" BIGINT,
    "task_id" BIGINT,

    CONSTRAINT "WithdrawalRequestWebsiteSaleProject_pkey" PRIMARY KEY ("withdrawal_request_id")
);


-- CreateIndex
CREATE INDEX "WithdrawalRequestWebsiteSaleProject_project_id_idx" ON "WithdrawalRequestWebsiteSaleProject"("project_id");


-- CreateIndex
CREATE INDEX "WithdrawalRequestWebsiteSaleProject_task_id_idx" ON "WithdrawalRequestWebsiteSaleProject"("task_id");


-- AddForeignKey
ALTER TABLE "WithdrawalRequestWebsiteSaleProject" ADD CONSTRAINT "WithdrawalRequestWebsiteSaleProject_withdrawal_request_id_fkey" FOREIGN KEY ("withdrawal_request_id") REFERENCES "withdrawal_request"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WithdrawalRequestWebsiteSaleProject" ADD CONSTRAINT "WithdrawalRequestWebsiteSaleProject_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ProjectProject"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "WithdrawalRequestWebsiteSaleProject" ADD CONSTRAINT "WithdrawalRequestWebsiteSaleProject_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "ProjectTask"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


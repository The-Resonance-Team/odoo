-- Slice S5, addon `stock_sms`: sms sidecars.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S5".

-- CreateTable
CREATE TABLE "CompanyStockSms" (
    "company_id" BIGINT NOT NULL,
    "has_received_warning_stock_sms" BOOLEAN,
    "stock_sms_confirmation_template_id" BIGINT,

    CONSTRAINT "CompanyStockSms_pkey" PRIMARY KEY ("company_id")
);


-- CreateIndex
CREATE INDEX "CompanyStockSms_stock_sms_confirmation_template_id_idx" ON "CompanyStockSms"("stock_sms_confirmation_template_id");


-- AddForeignKey
ALTER TABLE "CompanyStockSms" ADD CONSTRAINT "CompanyStockSms_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyStockSms" ADD CONSTRAINT "CompanyStockSms_stock_sms_confirmation_template_id_fkey" FOREIGN KEY ("stock_sms_confirmation_template_id") REFERENCES "SmsTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


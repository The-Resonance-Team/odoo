-- Slice S2, addon `sms_twilio`: twilio numbers.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "CompanySmsTwilio" (
    "company_id" BIGINT NOT NULL,
    "sms_provider" TEXT,
    "sms_twilio_account_sid" TEXT,
    "sms_twilio_auth_token" TEXT,

    CONSTRAINT "CompanySmsTwilio_pkey" PRIMARY KEY ("company_id")
);


-- CreateTable
CREATE TABLE "SmsSmsSmsTwilio" (
    "sms_sms_id" BIGINT NOT NULL,
    "record_company_id" BIGINT,

    CONSTRAINT "SmsSmsSmsTwilio_pkey" PRIMARY KEY ("sms_sms_id")
);


-- CreateTable
CREATE TABLE "SmsTrackerSmsTwilio" (
    "sms_tracker_id" BIGINT NOT NULL,
    "sms_twilio_sid" TEXT,

    CONSTRAINT "SmsTrackerSmsTwilio_pkey" PRIMARY KEY ("sms_tracker_id")
);


-- CreateTable
CREATE TABLE "SmsTwilioNumber" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "country_id" BIGINT NOT NULL,
    "number" TEXT NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "SmsTwilioNumber_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "SmsSmsSmsTwilio_record_company_id_idx" ON "SmsSmsSmsTwilio"("record_company_id");


-- CreateIndex
CREATE INDEX "SmsTwilioNumber_company_id_idx" ON "SmsTwilioNumber"("company_id");


-- CreateIndex
CREATE INDEX "SmsTwilioNumber_country_id_idx" ON "SmsTwilioNumber"("country_id");


-- AddForeignKey
ALTER TABLE "CompanySmsTwilio" ADD CONSTRAINT "CompanySmsTwilio_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsSmsSmsTwilio" ADD CONSTRAINT "SmsSmsSmsTwilio_sms_sms_id_fkey" FOREIGN KEY ("sms_sms_id") REFERENCES "SmsSms"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsSmsSmsTwilio" ADD CONSTRAINT "SmsSmsSmsTwilio_record_company_id_fkey" FOREIGN KEY ("record_company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsTrackerSmsTwilio" ADD CONSTRAINT "SmsTrackerSmsTwilio_sms_tracker_id_fkey" FOREIGN KEY ("sms_tracker_id") REFERENCES "SmsTracker"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsTwilioNumber" ADD CONSTRAINT "SmsTwilioNumber_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "SmsTwilioNumber" ADD CONSTRAINT "SmsTwilioNumber_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "CompanySmsTwilio" ADD CONSTRAINT "CompanySmsTwilio_sms_provider_check" CHECK (sms_provider IS NULL OR sms_provider IN ('iap', 'twilio'));

-- Slice S2, addon `mail_tracking`: message source sidecar.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "MailTrackingValue" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "field_id" BIGINT,
    "field_info" JSONB,
    "mail_message_id" BIGINT NOT NULL,
    "new_value_char" TEXT,
    "new_value_datetime" TIMESTAMPTZ(6),
    "new_value_float" DOUBLE PRECISION,
    "new_value_integer" INTEGER,
    "new_value_text" TEXT,
    "old_value_char" TEXT,
    "old_value_datetime" TIMESTAMPTZ(6),
    "old_value_float" DOUBLE PRECISION,
    "old_value_integer" INTEGER,
    "old_value_text" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "MailTrackingValue_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "MailMessageMailTracking" (
    "mail_message_id" BIGINT NOT NULL,
    "source_template_id" BIGINT,
    "source_view_id" BIGINT,

    CONSTRAINT "MailMessageMailTracking_pkey" PRIMARY KEY ("mail_message_id")
);


-- CreateIndex
CREATE INDEX "MailTrackingValue_field_id_idx" ON "MailTrackingValue"("field_id");


-- CreateIndex
CREATE INDEX "MailTrackingValue_mail_message_id_idx" ON "MailTrackingValue"("mail_message_id");


-- CreateIndex
CREATE INDEX "MailMessageMailTracking_source_template_id_idx" ON "MailMessageMailTracking"("source_template_id");


-- CreateIndex
CREATE INDEX "MailMessageMailTracking_source_view_id_idx" ON "MailMessageMailTracking"("source_view_id");


-- AddForeignKey
ALTER TABLE "MailTrackingValue" ADD CONSTRAINT "MailTrackingValue_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "ModelFieldMetadata"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailTrackingValue" ADD CONSTRAINT "MailTrackingValue_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageMailTracking" ADD CONSTRAINT "MailMessageMailTracking_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "MailMessage"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageMailTracking" ADD CONSTRAINT "MailMessageMailTracking_source_template_id_fkey" FOREIGN KEY ("source_template_id") REFERENCES "MailTemplate"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "MailMessageMailTracking" ADD CONSTRAINT "MailMessageMailTracking_source_view_id_fkey" FOREIGN KEY ("source_view_id") REFERENCES "View"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


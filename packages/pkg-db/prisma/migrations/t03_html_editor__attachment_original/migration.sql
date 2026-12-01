-- Slice S1, addon `html_editor`: sidecar for ir_attachment.original_id.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "AttachmentOriginal" (
    "attachment_id" BIGINT NOT NULL,
    "original_id" BIGINT NOT NULL,

    CONSTRAINT "AttachmentOriginal_pkey" PRIMARY KEY ("attachment_id")
);


-- CreateIndex
CREATE INDEX "AttachmentOriginal_original_id_idx" ON "AttachmentOriginal"("original_id");


-- AddForeignKey
ALTER TABLE "AttachmentOriginal" ADD CONSTRAINT "AttachmentOriginal_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AttachmentOriginal" ADD CONSTRAINT "AttachmentOriginal_original_id_fkey" FOREIGN KEY ("original_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


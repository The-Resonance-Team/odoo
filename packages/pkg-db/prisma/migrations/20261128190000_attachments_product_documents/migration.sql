-- CreateTable
CREATE TABLE "Attachment" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "resource_name" TEXT,
    "resource_model" TEXT,
    "resource_field" TEXT,
    "resource_id" BIGINT,
    "company_id" BIGINT,
    "attachment_type" TEXT NOT NULL,
    "url" VARCHAR(1024),
    "is_public" BOOLEAN,
    "access_token" TEXT,
    "database_data" BYTEA,
    "stored_filename" TEXT,
    "file_size" INTEGER,
    "checksum" VARCHAR(40),
    "mimetype" TEXT,
    "indexed_content" TEXT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductDocument" (
    "id" BIGSERIAL NOT NULL,
    "attachment_id" BIGINT NOT NULL,
    "active" BOOLEAN,
    "sequence" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ProductDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Attachment_company_id_idx" ON "Attachment"("company_id");

-- CreateIndex
CREATE INDEX "Attachment_url_idx" ON "Attachment"("url") WHERE (url IS NOT NULL);

-- CreateIndex
CREATE INDEX "Attachment_stored_filename_idx" ON "Attachment"("stored_filename");

-- CreateIndex
CREATE INDEX "Attachment_resource_model_resource_id_idx" ON "Attachment"("resource_model", "resource_id");

-- CreateIndex
CREATE UNIQUE INDEX "ProductDocument_attachment_id_key" ON "ProductDocument"("attachment_id");

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ProductDocument" ADD CONSTRAINT "ProductDocument_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "Attachment"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


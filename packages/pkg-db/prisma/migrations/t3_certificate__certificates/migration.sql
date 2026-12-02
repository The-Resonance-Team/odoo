-- Slice S1, addon `certificate`: certificates and keys.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "CertificateKey" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "name" TEXT,
    "password" TEXT,
    "loading_error" TEXT,
    "public" BOOLEAN,
    "active" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CertificateKey_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "Certificate" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "private_key_id" BIGINT,
    "public_key_id" BIGINT,
    "name" TEXT,
    "pkcs_password" TEXT,
    "scope" TEXT,
    "content_format" TEXT,
    "subject_common_name" TEXT,
    "serial_number" TEXT,
    "loading_error" TEXT,
    "active" BOOLEAN,
    "date_start" TIMESTAMPTZ(6),
    "date_end" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "Certificate_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "CertificateKey_company_id_idx" ON "CertificateKey"("company_id");


-- CreateIndex
CREATE INDEX "Certificate_company_id_idx" ON "Certificate"("company_id");


-- CreateIndex
CREATE INDEX "Certificate_private_key_id_idx" ON "Certificate"("private_key_id");


-- CreateIndex
CREATE INDEX "Certificate_public_key_id_idx" ON "Certificate"("public_key_id");


-- AddForeignKey
ALTER TABLE "CertificateKey" ADD CONSTRAINT "CertificateKey_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_private_key_id_fkey" FOREIGN KEY ("private_key_id") REFERENCES "CertificateKey"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_public_key_id_fkey" FOREIGN KEY ("public_key_id") REFERENCES "CertificateKey"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_content_format_check" CHECK (content_format IS NULL OR content_format IN ('der', 'pem', 'pkcs12'));

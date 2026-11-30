-- Slice S4, addon `account_edi_proxy_client`: edi proxy.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S4".

-- CreateTable
CREATE TABLE "AccountEdiProxyClientUser" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "edi_identification" TEXT NOT NULL,
    "edi_mode" TEXT,
    "id_client" TEXT NOT NULL,
    "is_token_out_of_sync" BOOLEAN,
    "private_key_id" BIGINT NOT NULL,
    "proxy_type" TEXT NOT NULL,
    "refresh_token" TEXT,
    "token_sync_version" INTEGER,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "AccountEdiProxyClientUser_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "AccountEdiProxyClientUser_private_key_id_idx" ON "AccountEdiProxyClientUser"("private_key_id");


-- CreateIndex
CREATE UNIQUE INDEX "account_edi_proxy_client_user__unique_id_client" ON "AccountEdiProxyClientUser"("id_client");


-- CreateIndex
CREATE UNIQUE INDEX "account_edi_proxy_client_user__unique_active_company_proxy" ON "AccountEdiProxyClientUser"("company_id", "proxy_type", "edi_mode") WHERE (active IS TRUE);


-- AddForeignKey
ALTER TABLE "AccountEdiProxyClientUser" ADD CONSTRAINT "AccountEdiProxyClientUser_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "AccountEdiProxyClientUser" ADD CONSTRAINT "AccountEdiProxyClientUser_private_key_id_fkey" FOREIGN KEY ("private_key_id") REFERENCES "CertificateKey"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "AccountEdiProxyClientUser" ADD CONSTRAINT "AccountEdiProxyClientUser_edi_mode_check" CHECK ("edi_mode" IS NULL OR "edi_mode" IN ('prod', 'test', 'demo'));

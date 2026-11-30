-- Slice S1, addon `auth_ldap`: LDAP servers per company.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "CompanyLdap" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT NOT NULL,
    "template_user_id" BIGINT,
    "sequence" INTEGER,
    "ldap_server" TEXT NOT NULL,
    "ldap_server_port" INTEGER NOT NULL,
    "ldap_binddn" TEXT,
    "ldap_password" TEXT,
    "ldap_filter" TEXT NOT NULL,
    "ldap_base" TEXT NOT NULL,
    "create_user" BOOLEAN,
    "ldap_tls" BOOLEAN,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "CompanyLdap_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "CompanyLdap_company_id_idx" ON "CompanyLdap"("company_id");


-- CreateIndex
CREATE INDEX "CompanyLdap_template_user_id_idx" ON "CompanyLdap"("template_user_id");


-- AddForeignKey
ALTER TABLE "CompanyLdap" ADD CONSTRAINT "CompanyLdap_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "CompanyLdap" ADD CONSTRAINT "CompanyLdap_template_user_id_fkey" FOREIGN KEY ("template_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


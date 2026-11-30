-- CreateTable
CREATE TABLE "ClearingLabel" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "country_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "ClearingLabel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerBankAccount" (
    "id" BIGSERIAL NOT NULL,
    "partner_id" BIGINT NOT NULL,
    "company_id" BIGINT,
    "country_id" BIGINT,
    "region_id" BIGINT,
    "clearing_label_id" BIGINT NOT NULL,
    "sequence" INTEGER,
    "account_number" TEXT NOT NULL,
    "sanitized_account_number" TEXT,
    "holder_name" TEXT,
    "bank_name" TEXT,
    "street" TEXT,
    "street2" TEXT,
    "postal_code" TEXT,
    "city" TEXT,
    "bank_bic" TEXT,
    "clearing_number" TEXT,
    "note" TEXT,
    "active" BOOLEAN,
    "allow_outgoing_payment" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "PartnerBankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Language" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "iso_code" TEXT,
    "url_code" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "date_format" TEXT NOT NULL,
    "time_format" TEXT NOT NULL,
    "week_start" TEXT NOT NULL,
    "grouping" TEXT NOT NULL,
    "decimal_point" TEXT NOT NULL,
    "thousands_separator" TEXT,
    "active" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "Language_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CountryGroup" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "code" TEXT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "CountryGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CountryGroupMember" (
    "country_id" BIGINT NOT NULL,
    "group_id" BIGINT NOT NULL,

    CONSTRAINT "CountryGroupMember_pkey" PRIMARY KEY ("country_id","group_id")
);

-- CreateIndex
CREATE INDEX "PartnerBankAccount_bank_bic_idx" ON "PartnerBankAccount"("bank_bic");

-- CreateIndex
CREATE INDEX "PartnerBankAccount_company_id_idx" ON "PartnerBankAccount"("company_id");

-- CreateIndex
CREATE INDEX "PartnerBankAccount_country_id_idx" ON "PartnerBankAccount"("country_id");

-- CreateIndex
CREATE INDEX "PartnerBankAccount_partner_id_idx" ON "PartnerBankAccount"("partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "PartnerBankAccount_sanitized_account_number_partner_id_key" ON "PartnerBankAccount"("sanitized_account_number", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "Language_name_key" ON "Language"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Language_code_key" ON "Language"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Language_url_code_key" ON "Language"("url_code");

-- CreateIndex
CREATE UNIQUE INDEX "CountryGroup_code_key" ON "CountryGroup"("code");

-- CreateIndex
CREATE INDEX "CountryGroupMember_group_id_country_id_idx" ON "CountryGroupMember"("group_id", "country_id");

-- AddForeignKey
ALTER TABLE "ClearingLabel" ADD CONSTRAINT "ClearingLabel_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerBankAccount" ADD CONSTRAINT "PartnerBankAccount_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerBankAccount" ADD CONSTRAINT "PartnerBankAccount_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerBankAccount" ADD CONSTRAINT "PartnerBankAccount_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerBankAccount" ADD CONSTRAINT "PartnerBankAccount_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "CountryRegion"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerBankAccount" ADD CONSTRAINT "PartnerBankAccount_clearing_label_id_fkey" FOREIGN KEY ("clearing_label_id") REFERENCES "ClearingLabel"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CountryGroupMember" ADD CONSTRAINT "CountryGroupMember_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "Country"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CountryGroupMember" ADD CONSTRAINT "CountryGroupMember_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "CountryGroup"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

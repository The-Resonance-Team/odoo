-- Slice S1, addon `iap`: services, packs, accounts and their company and user links.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S1".

-- CreateTable
CREATE TABLE "IapService" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "technical_name" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "description" JSONB NOT NULL,
    "unit_name" JSONB NOT NULL,
    "price_description" JSONB,
    "integer_balance" BOOLEAN NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "IapService_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "IapServicePack" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "service_id" BIGINT NOT NULL,
    "iap_service_pack_identifier" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "credit" DOUBLE PRECISION NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "IapServicePack_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "IapAccount" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "service_id" BIGINT NOT NULL,
    "name" TEXT,
    "account_token" VARCHAR(43),
    "state" TEXT,
    "service_locked" BOOLEAN,
    "balance_amount" DOUBLE PRECISION,
    "warning_threshold" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "IapAccount_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "IapAccountCompany" (
    "account_id" BIGINT NOT NULL,
    "company_id" BIGINT NOT NULL,

    CONSTRAINT "IapAccountCompany_pkey" PRIMARY KEY ("account_id","company_id")
);


-- CreateTable
CREATE TABLE "IapAccountWarningUser" (
    "account_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "IapAccountWarningUser_pkey" PRIMARY KEY ("account_id","user_id")
);


-- CreateIndex
CREATE UNIQUE INDEX "iap_service_unique_technical_name" ON "IapService"("technical_name");


-- CreateIndex
CREATE UNIQUE INDEX "iap_service_pack_unique_iap_service_pack_identifier" ON "IapServicePack"("iap_service_pack_identifier");


-- CreateIndex
CREATE INDEX "IapServicePack_service_id_idx" ON "IapServicePack"("service_id");


-- CreateIndex
CREATE INDEX "IapAccount_service_id_idx" ON "IapAccount"("service_id");


-- CreateIndex
CREATE INDEX "IapAccountCompany_company_id_account_id_idx" ON "IapAccountCompany"("company_id", "account_id");


-- CreateIndex
CREATE INDEX "IapAccountWarningUser_user_id_account_id_idx" ON "IapAccountWarningUser"("user_id", "account_id");


-- AddForeignKey
ALTER TABLE "IapServicePack" ADD CONSTRAINT "IapServicePack_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "IapService"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "IapAccount" ADD CONSTRAINT "IapAccount_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "IapService"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "IapAccountCompany" ADD CONSTRAINT "IapAccountCompany_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "IapAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "IapAccountCompany" ADD CONSTRAINT "IapAccountCompany_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "IapAccountWarningUser" ADD CONSTRAINT "IapAccountWarningUser_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "IapAccount"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "IapAccountWarningUser" ADD CONSTRAINT "IapAccountWarningUser_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "IapAccount" ADD CONSTRAINT "IapAccount_state_check" CHECK (state IS NULL OR state IN ('banned', 'registered', 'unregistered'));
ALTER TABLE "IapService" ADD CONSTRAINT "IapService_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "IapService" ADD CONSTRAINT "IapService_description_object_check" CHECK (description IS NULL OR jsonb_typeof(description) = 'object');
ALTER TABLE "IapService" ADD CONSTRAINT "IapService_unit_name_object_check" CHECK (unit_name IS NULL OR jsonb_typeof(unit_name) = 'object');
ALTER TABLE "IapService" ADD CONSTRAINT "IapService_price_description_object_check" CHECK (price_description IS NULL OR jsonb_typeof(price_description) = 'object');

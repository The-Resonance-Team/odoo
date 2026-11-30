-- Slice S2, addon `digest`: digests tips.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S2".

-- CreateTable
CREATE TABLE "DigestDigest" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "company_id" BIGINT,
    "kpi_mail_message_total" BOOLEAN,
    "kpi_res_users_connected" BOOLEAN,
    "name" JSONB NOT NULL,
    "next_run_date" DATE,
    "periodicity" TEXT NOT NULL,
    "state" TEXT,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DigestDigest_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DigestTip" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "group_id" BIGINT,
    "name" JSONB,
    "sequence" INTEGER,
    "tip_description" JSONB,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "DigestTip_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "DigestUser" (
    "digest_digest_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "DigestUser_pkey" PRIMARY KEY ("digest_digest_id","res_users_id")
);


-- CreateTable
CREATE TABLE "DigestTipUser" (
    "digest_tip_id" BIGINT NOT NULL,
    "res_users_id" BIGINT NOT NULL,

    CONSTRAINT "DigestTipUser_pkey" PRIMARY KEY ("digest_tip_id","res_users_id")
);


-- CreateIndex
CREATE INDEX "DigestDigest_company_id_idx" ON "DigestDigest"("company_id");


-- CreateIndex
CREATE INDEX "DigestTip_group_id_idx" ON "DigestTip"("group_id");


-- CreateIndex
CREATE INDEX "DigestUser_res_users_id_digest_digest_id_idx" ON "DigestUser"("res_users_id", "digest_digest_id");


-- CreateIndex
CREATE INDEX "DigestTipUser_res_users_id_digest_tip_id_idx" ON "DigestTipUser"("res_users_id", "digest_tip_id");


-- AddForeignKey
ALTER TABLE "DigestDigest" ADD CONSTRAINT "DigestDigest_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestTip" ADD CONSTRAINT "DigestTip_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "Role"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestUser" ADD CONSTRAINT "DigestUser_digest_digest_id_fkey" FOREIGN KEY ("digest_digest_id") REFERENCES "DigestDigest"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestUser" ADD CONSTRAINT "DigestUser_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestTipUser" ADD CONSTRAINT "DigestTipUser_digest_tip_id_fkey" FOREIGN KEY ("digest_tip_id") REFERENCES "DigestTip"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "DigestTipUser" ADD CONSTRAINT "DigestTipUser_res_users_id_fkey" FOREIGN KEY ("res_users_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "DigestDigest" ADD CONSTRAINT "DigestDigest_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "DigestDigest" ADD CONSTRAINT "DigestDigest_periodicity_check" CHECK (periodicity IS NULL OR periodicity IN ('daily', 'weekly', 'monthly', 'quarterly'));
ALTER TABLE "DigestDigest" ADD CONSTRAINT "DigestDigest_state_check" CHECK (state IS NULL OR state IN ('activated', 'deactivated'));
ALTER TABLE "DigestTip" ADD CONSTRAINT "DigestTip_name_object_check" CHECK (name IS NULL OR jsonb_typeof(name) = 'object');
ALTER TABLE "DigestTip" ADD CONSTRAINT "DigestTip_tip_description_object_check" CHECK (tip_description IS NULL OR jsonb_typeof(tip_description) = 'object');

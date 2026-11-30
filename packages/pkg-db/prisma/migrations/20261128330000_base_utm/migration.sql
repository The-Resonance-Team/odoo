-- Source: odoo-old/addons/utm/models/{utm_campaign,utm_stage,utm_medium,
-- utm_source,utm_tag,utm_mixin}.py and a fresh isolated Odoo 20
-- `utm,sales_team` profile on Docker PostgreSQL 17.12.
-- Physical evidence: /tmp/opencode/odoo-community-inventory.7J7Y1m/
-- utm-ref-pg17.txt. Additive only; no prior row changes. utm.mixin is
-- abstract and gets no table. utm_tag_rel column1 (tag_id) references
-- utm_campaign and column2 (campaign_id) references utm_tag, exactly as
-- the source declaration and captured catalog show. Named UNIQUE
-- constraints are built from the compatible unique indexes.

BEGIN;
-- CreateTable
CREATE TABLE "UtmCampaign" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "title" JSONB NOT NULL,
    "user_id" BIGINT NOT NULL,
    "stage_id" BIGINT NOT NULL,
    "active" BOOLEAN,
    "is_auto_campaign" BOOLEAN,
    "color" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "UtmCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UtmStage" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "UtmStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UtmMedium" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "UtmMedium_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UtmSource" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "UtmSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UtmTag" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "color" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "UtmTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UtmTagRel" (
    "tag_id" BIGINT NOT NULL,
    "campaign_id" BIGINT NOT NULL,

    CONSTRAINT "UtmTagRel_pkey" PRIMARY KEY ("tag_id","campaign_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "utm_campaign_unique_name" ON "UtmCampaign"("name");

-- CreateIndex
CREATE UNIQUE INDEX "utm_medium_unique_name" ON "UtmMedium"("name");

-- CreateIndex
CREATE UNIQUE INDEX "utm_source_unique_name" ON "UtmSource"("name");

-- CreateIndex
CREATE UNIQUE INDEX "utm_tag_name_uniq" ON "UtmTag"("name");

-- CreateIndex
CREATE INDEX "utm_tag_rel_campaign_id_tag_id_idx" ON "UtmTagRel"("campaign_id", "tag_id");

-- AddForeignKey
ALTER TABLE "UtmCampaign" ADD CONSTRAINT "UtmCampaign_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "UtmCampaign" ADD CONSTRAINT "UtmCampaign_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "UtmStage"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "UtmTagRel" ADD CONSTRAINT "UtmTagRel_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "UtmCampaign"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "UtmTagRel" ADD CONSTRAINT "UtmTagRel_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "UtmTag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- Source SQL constraints: named UNIQUE constraints reusing the indexes above.
ALTER TABLE "UtmCampaign" ADD CONSTRAINT "utm_campaign_unique_name" UNIQUE USING INDEX "utm_campaign_unique_name";
ALTER TABLE "UtmMedium" ADD CONSTRAINT "utm_medium_unique_name" UNIQUE USING INDEX "utm_medium_unique_name";
ALTER TABLE "UtmSource" ADD CONSTRAINT "utm_source_unique_name" UNIQUE USING INDEX "utm_source_unique_name";
ALTER TABLE "UtmTag" ADD CONSTRAINT "utm_tag_name_uniq" UNIQUE USING INDEX "utm_tag_name_uniq";

COMMIT;

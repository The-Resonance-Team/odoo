-- Source: odoo-old/addons/sales_team/models/{crm_team,crm_team_member,
-- crm_tag,res_users}.py and a fresh isolated Odoo 20 `sales_team` profile
-- on Docker PostgreSQL 17.12 (29 installed addons, not sales-team-only).
-- Physical evidence: /tmp/opencode/odoo-community-inventory.7J7Y1m/
-- salesteam-ref-pg17.txt. Additive only: User gains a nullable sale_team_id
-- column; no prior row value changes. ORM defaults are not SQL defaults.
-- Computed member_ids/crm_team_ids are backed by CrmTeamMember, never a
-- second membership table. No SQL unique constraint on active membership.

BEGIN;
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "sale_team_id" BIGINT;

-- CreateTable
CREATE TABLE "SalesTeam" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "sequence" INTEGER,
    "active" BOOLEAN,
    "company_id" BIGINT,
    "user_id" BIGINT,
    "color" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "SalesTeam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmTeamMember" (
    "id" BIGSERIAL NOT NULL,
    "crm_team_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "active" BOOLEAN,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "CrmTeamMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmTag" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "color" INTEGER,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "CrmTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamFavoriteUser" (
    "team_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "TeamFavoriteUser_pkey" PRIMARY KEY ("team_id","user_id")
);

-- CreateIndex
CREATE INDEX "crm_team__company_id_index" ON "SalesTeam"("company_id");

-- CreateIndex
CREATE INDEX "crm_team_member__crm_team_id_index" ON "CrmTeamMember"("crm_team_id");

-- CreateIndex
CREATE INDEX "crm_team_member__user_id_index" ON "CrmTeamMember"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "crm_tag_name_uniq" ON "CrmTag"("name");

-- CreateIndex
CREATE INDEX "team_favorite_user_rel_user_id_team_id_idx" ON "TeamFavoriteUser"("user_id", "team_id");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_sale_team_id_fkey" FOREIGN KEY ("sale_team_id") REFERENCES "SalesTeam"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "SalesTeam" ADD CONSTRAINT "SalesTeam_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "SalesTeam" ADD CONSTRAINT "SalesTeam_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CrmTeamMember" ADD CONSTRAINT "CrmTeamMember_crm_team_id_fkey" FOREIGN KEY ("crm_team_id") REFERENCES "SalesTeam"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CrmTeamMember" ADD CONSTRAINT "CrmTeamMember_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "TeamFavoriteUser" ADD CONSTRAINT "TeamFavoriteUser_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "SalesTeam"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "TeamFavoriteUser" ADD CONSTRAINT "TeamFavoriteUser_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


COMMIT;

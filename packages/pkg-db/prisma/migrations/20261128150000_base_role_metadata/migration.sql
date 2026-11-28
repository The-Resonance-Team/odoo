-- AlterTable
ALTER TABLE "Role" ADD COLUMN     "api_key_duration_days" DOUBLE PRECISION,
ADD COLUMN     "privilege_id" BIGINT;

-- CreateTable
CREATE TABLE "RolePrivilege" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "description" JSONB,
    "placeholder" JSONB,
    "sequence" INTEGER,
    "category_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "RolePrivilege_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AddonCategory" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "description" JSONB,
    "sequence" INTEGER,
    "visible" BOOLEAN,
    "exclusive" BOOLEAN,
    "parent_id" BIGINT,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "AddonCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DecimalPrecision" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "digits" INTEGER NOT NULL,
    "created_at" TIMESTAMP(6),
    "updated_at" TIMESTAMP(6),

    CONSTRAINT "DecimalPrecision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RolePrivilege_category_id_idx" ON "RolePrivilege"("category_id");

-- CreateIndex
CREATE INDEX "AddonCategory_parent_id_idx" ON "AddonCategory"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "DecimalPrecision_name_key" ON "DecimalPrecision"("name");

-- CreateIndex
CREATE INDEX "Role_privilege_id_idx" ON "Role"("privilege_id");

-- AddForeignKey
ALTER TABLE "Role" ADD CONSTRAINT "Role_privilege_id_fkey" FOREIGN KEY ("privilege_id") REFERENCES "RolePrivilege"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "RolePrivilege" ADD CONSTRAINT "RolePrivilege_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "AddonCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "AddonCategory" ADD CONSTRAINT "AddonCategory_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "AddonCategory"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- PostgreSQL-only source check; existing rows receive NULL for the new column.
ALTER TABLE "Role" ADD CONSTRAINT "Role_api_key_duration_days_check"
CHECK ("api_key_duration_days" >= 0);

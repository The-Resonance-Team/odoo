-- Slice S19, addon `website_customer`: partner tags.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). See docs/DIFF.md "Port stack: slice S19".

-- CreateTable
CREATE TABLE "res_partner_tag" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "active" BOOLEAN,
    "classname" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "res_partner_tag_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "res_partner_res_partner_tag_rel" (
    "partner_id" BIGINT NOT NULL,
    "tag_id" BIGINT NOT NULL,

    CONSTRAINT "res_partner_res_partner_tag_rel_pkey" PRIMARY KEY ("partner_id","tag_id")
);


-- CreateIndex
CREATE INDEX "res_partner_res_partner_tag_rel_tag_id_partner_id_idx" ON "res_partner_res_partner_tag_rel"("tag_id", "partner_id");


-- AddForeignKey
ALTER TABLE "res_partner_res_partner_tag_rel" ADD CONSTRAINT "res_partner_res_partner_tag_rel_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "res_partner_res_partner_tag_rel" ADD CONSTRAINT "res_partner_res_partner_tag_rel_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "res_partner_tag"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new or the columns are new and empty, so no NOT VALID step).
ALTER TABLE "res_partner_tag" ADD CONSTRAINT "res_partner_tag_name_object_check" CHECK ("name" IS NULL OR jsonb_typeof("name") = 'object');

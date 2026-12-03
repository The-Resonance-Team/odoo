-- Slice S11, addon `marketing_card`: store the Odoo column name exactly (docs/DIFF.md "Port stack: slice S11").
-- Renames only; no data changes. The Prisma field names are unchanged, only @map moves.

ALTER TABLE "CardCampaign" RENAME COLUMN "content_sub_section_1" TO "content_sub_section1";
ALTER TABLE "CardCampaign" RENAME COLUMN "content_sub_section_2" TO "content_sub_section2";
ALTER TABLE "CardCampaign" RENAME CONSTRAINT "CardCampaign_content_sub_section_1_object_check" TO "CardCampaign_content_sub_section1_object_check";
ALTER TABLE "CardCampaign" RENAME CONSTRAINT "CardCampaign_content_sub_section_2_object_check" TO "CardCampaign_content_sub_section2_object_check";

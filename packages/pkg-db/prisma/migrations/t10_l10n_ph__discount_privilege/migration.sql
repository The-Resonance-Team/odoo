-- Slice S24 follow-up, addon `l10n_ph_invoice`: `l10n_ph_discount_privilege` without its tax-linked column.
-- Storage only. New tables use GENERATED ALWAYS AS IDENTITY ids (ADR 0003), timestamptz(6) (ADR 0004)
-- and CHECK-constrained strings for closed selections (ADR 0005). `fiscal_position_id` is not created: it waits for the tax schema ticket.
-- See docs/DIFF.md "Port stack: slice S24".

-- CreateTable
CREATE TABLE "l10n_ph_discount_privilege" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "account_id" BIGINT NOT NULL,
    "active" BOOLEAN,
    "company_id" BIGINT NOT NULL,
    "discount_amount" DECIMAL NOT NULL,
    "discount_type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "l10n_ph_discount_privilege_pkey" PRIMARY KEY ("id")
);


-- CreateTable
CREATE TABLE "l10n_ph_discount_privilege_product_category_rel" (
    "l10n_ph_discount_privilege_id" BIGINT NOT NULL,
    "product_category_id" BIGINT NOT NULL,

    CONSTRAINT "l10n_ph_discount_privilege_product_category_rel_pkey" PRIMARY KEY ("l10n_ph_discount_privilege_id","product_category_id")
);


-- CreateIndex
CREATE INDEX "l10n_ph_discount_privilege_account_id_idx" ON "l10n_ph_discount_privilege"("account_id");


-- CreateIndex
CREATE INDEX "l10n_ph_discount_privilege_company_id_idx" ON "l10n_ph_discount_privilege"("company_id");


-- CreateIndex
CREATE UNIQUE INDEX "l10n_ph_discount_privilege__name_company_uniq" ON "l10n_ph_discount_privilege"("name", "company_id");


-- CreateIndex
CREATE INDEX "l10n_ph_discount_privilege_product_category_rel_product_cat_idx" ON "l10n_ph_discount_privilege_product_category_rel"("product_category_id", "l10n_ph_discount_privilege_id");


-- AddForeignKey
ALTER TABLE "l10n_ph_discount_privilege" ADD CONSTRAINT "l10n_ph_discount_privilege_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "AccountAccount"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_ph_discount_privilege" ADD CONSTRAINT "l10n_ph_discount_privilege_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_ph_discount_privilege_product_category_rel" ADD CONSTRAINT "l10n_ph_discount_privilege_categ_rel_privilege_fkey" FOREIGN KEY ("l10n_ph_discount_privilege_id") REFERENCES "l10n_ph_discount_privilege"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- AddForeignKey
ALTER TABLE "l10n_ph_discount_privilege_product_category_rel" ADD CONSTRAINT "l10n_ph_discount_privilege_categ_rel_categ_fkey" FOREIGN KEY ("product_category_id") REFERENCES "ProductCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- CHECK constraints (tables are new, so no NOT VALID step).
ALTER TABLE "l10n_ph_discount_privilege" ADD CONSTRAINT "l10n_ph_discount_privilege_discount_type_check" CHECK ("discount_type" IN ('pwd', 'sc', 'special'));

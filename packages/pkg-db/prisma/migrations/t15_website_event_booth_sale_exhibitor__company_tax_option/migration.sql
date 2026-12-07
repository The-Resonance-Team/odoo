-- ADR 0012 company tax option policy.
-- New behavior of this rewrite, not an Odoo table: Odoo enables an override by
-- installing the addon. option_id is validated against the pkg-tax catalog by
-- the write service.

CREATE TABLE "company_tax_option" (
    "company_id" BIGINT NOT NULL,
    "option_id" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6),

    CONSTRAINT "company_tax_option_pkey" PRIMARY KEY ("company_id","option_id")
);

ALTER TABLE "company_tax_option" ADD CONSTRAINT "company_tax_option_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

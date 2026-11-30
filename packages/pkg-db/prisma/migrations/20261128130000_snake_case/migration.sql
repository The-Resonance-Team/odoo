BEGIN;

-- Rename columns in place. PostgreSQL retains their data, keys, and references.
ALTER TABLE "User" RENAME COLUMN "partnerId" TO "partner_id";
ALTER TABLE "User" RENAME COLUMN "defaultCompanyId" TO "default_company_id";
ALTER TABLE "User" RENAME COLUMN "isShared" TO "is_shared";
ALTER TABLE "User" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "User" RENAME COLUMN "updatedAt" TO "updated_at";

ALTER TABLE "UserCompany" RENAME COLUMN "userId" TO "user_id";
ALTER TABLE "UserCompany" RENAME COLUMN "companyId" TO "company_id";

ALTER TABLE "Role" RENAME COLUMN "isShared" TO "is_shared";
ALTER TABLE "Role" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "Role" RENAME COLUMN "updatedAt" TO "updated_at";

ALTER TABLE "UserRole" RENAME COLUMN "userId" TO "user_id";
ALTER TABLE "UserRole" RENAME COLUMN "roleId" TO "role_id";
ALTER TABLE "RoleInheritance" RENAME COLUMN "roleId" TO "role_id";
ALTER TABLE "RoleInheritance" RENAME COLUMN "impliedRoleId" TO "implied_role_id";

ALTER TABLE "Country" RENAME COLUMN "phoneCode" TO "phone_code";
ALTER TABLE "Country" RENAME COLUMN "namePosition" TO "name_position";
ALTER TABLE "Country" RENAME COLUMN "postalRequirement" TO "postal_requirement";
ALTER TABLE "Country" RENAME COLUMN "taxLabel" TO "tax_label";
ALTER TABLE "Country" RENAME COLUMN "addressFormat" TO "address_format";
ALTER TABLE "Country" RENAME COLUMN "stateRequired" TO "state_required";
ALTER TABLE "Country" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "Country" RENAME COLUMN "updatedAt" TO "updated_at";
ALTER TABLE "Country" RENAME COLUMN "currencyId" TO "currency_id";

ALTER TABLE "CountryRegion" RENAME COLUMN "countryId" TO "country_id";
ALTER TABLE "CountryRegion" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "CountryRegion" RENAME COLUMN "updatedAt" TO "updated_at";

ALTER TABLE "Currency" RENAME COLUMN "isoNumeric" TO "iso_numeric";
ALTER TABLE "Currency" RENAME COLUMN "fullName" TO "full_name";
ALTER TABLE "Currency" RENAME COLUMN "decimalPlaces" TO "decimal_places";
ALTER TABLE "Currency" RENAME COLUMN "unitLabel" TO "unit_label";
ALTER TABLE "Currency" RENAME COLUMN "subunitLabel" TO "subunit_label";
ALTER TABLE "Currency" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "Currency" RENAME COLUMN "updatedAt" TO "updated_at";

ALTER TABLE "CurrencyRate" RENAME COLUMN "currencyId" TO "currency_id";
ALTER TABLE "CurrencyRate" RENAME COLUMN "companyId" TO "company_id";
ALTER TABLE "CurrencyRate" RENAME COLUMN "effectiveDate" TO "effective_date";
ALTER TABLE "CurrencyRate" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "CurrencyRate" RENAME COLUMN "updatedAt" TO "updated_at";

ALTER TABLE "Company" RENAME COLUMN "partnerId" TO "partner_id";
ALTER TABLE "Company" RENAME COLUMN "currencyId" TO "currency_id";
ALTER TABLE "Company" RENAME COLUMN "parentId" TO "parent_id";
ALTER TABLE "Company" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "Company" RENAME COLUMN "updatedAt" TO "updated_at";

ALTER TABLE "Partner" RENAME COLUMN "completeName" TO "complete_name";
ALTER TABLE "Partner" RENAME COLUMN "isCompany" TO "is_company";
ALTER TABLE "Partner" RENAME COLUMN "isEmployee" TO "is_employee";
ALTER TABLE "Partner" RENAME COLUMN "isShared" TO "is_shared";
ALTER TABLE "Partner" RENAME COLUMN "taxIdentifier" TO "tax_identifier";
ALTER TABLE "Partner" RENAME COLUMN "additionalIds" TO "additional_ids";
ALTER TABLE "Partner" RENAME COLUMN "jobTitle" TO "job_title";
ALTER TABLE "Partner" RENAME COLUMN "postalCode" TO "postal_code";
ALTER TABLE "Partner" RENAME COLUMN "commercialName" TO "commercial_name";
ALTER TABLE "Partner" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "Partner" RENAME COLUMN "updatedAt" TO "updated_at";
ALTER TABLE "Partner" RENAME COLUMN "companyId" TO "company_id";
ALTER TABLE "Partner" RENAME COLUMN "parentId" TO "parent_id";
ALTER TABLE "Partner" RENAME COLUMN "commercialPartnerId" TO "commercial_partner_id";
ALTER TABLE "Partner" RENAME COLUMN "countryId" TO "country_id";
ALTER TABLE "Partner" RENAME COLUMN "regionId" TO "region_id";
ALTER TABLE "Partner" RENAME COLUMN "salespersonId" TO "salesperson_id";
ALTER TABLE "Partner" RENAME COLUMN "industryId" TO "industry_id";

ALTER TABLE "PartnerCategory" RENAME COLUMN "parentPath" TO "parent_path";
ALTER TABLE "PartnerCategory" RENAME COLUMN "parentId" TO "parent_id";
ALTER TABLE "PartnerCategory" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "PartnerCategory" RENAME COLUMN "updatedAt" TO "updated_at";
ALTER TABLE "PartnerCategoryMember" RENAME COLUMN "categoryId" TO "category_id";
ALTER TABLE "PartnerCategoryMember" RENAME COLUMN "partnerId" TO "partner_id";
ALTER TABLE "PartnerIndustry" RENAME COLUMN "fullName" TO "full_name";
ALTER TABLE "PartnerIndustry" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "PartnerIndustry" RENAME COLUMN "updatedAt" TO "updated_at";

-- Rename existing objects to Prisma's names without rebuilding them.
ALTER TABLE "Company" RENAME CONSTRAINT "Company_currencyId_fkey" TO "Company_currency_id_fkey";
ALTER TABLE "Company" RENAME CONSTRAINT "Company_parentId_fkey" TO "Company_parent_id_fkey";
ALTER TABLE "Company" RENAME CONSTRAINT "Company_partnerId_fkey" TO "Company_partner_id_fkey";
ALTER TABLE "Country" RENAME CONSTRAINT "Country_currencyId_fkey" TO "Country_currency_id_fkey";
ALTER TABLE "CountryRegion" RENAME CONSTRAINT "CountryRegion_countryId_fkey" TO "CountryRegion_country_id_fkey";
ALTER TABLE "CurrencyRate" RENAME CONSTRAINT "CurrencyRate_companyId_fkey" TO "CurrencyRate_company_id_fkey";
ALTER TABLE "CurrencyRate" RENAME CONSTRAINT "CurrencyRate_currencyId_fkey" TO "CurrencyRate_currency_id_fkey";
ALTER TABLE "Partner" RENAME CONSTRAINT "Partner_commercialPartnerId_fkey" TO "Partner_commercial_partner_id_fkey";
ALTER TABLE "Partner" RENAME CONSTRAINT "Partner_companyId_fkey" TO "Partner_company_id_fkey";
ALTER TABLE "Partner" RENAME CONSTRAINT "Partner_countryId_fkey" TO "Partner_country_id_fkey";
ALTER TABLE "Partner" RENAME CONSTRAINT "Partner_industryId_fkey" TO "Partner_industry_id_fkey";
ALTER TABLE "Partner" RENAME CONSTRAINT "Partner_parentId_fkey" TO "Partner_parent_id_fkey";
ALTER TABLE "Partner" RENAME CONSTRAINT "Partner_regionId_fkey" TO "Partner_region_id_fkey";
ALTER TABLE "Partner" RENAME CONSTRAINT "Partner_salespersonId_fkey" TO "Partner_salesperson_id_fkey";
ALTER TABLE "PartnerCategory" RENAME CONSTRAINT "PartnerCategory_parentId_fkey" TO "PartnerCategory_parent_id_fkey";
ALTER TABLE "PartnerCategoryMember" RENAME CONSTRAINT "PartnerCategoryMember_categoryId_fkey" TO "PartnerCategoryMember_category_id_fkey";
ALTER TABLE "PartnerCategoryMember" RENAME CONSTRAINT "PartnerCategoryMember_partnerId_fkey" TO "PartnerCategoryMember_partner_id_fkey";
ALTER TABLE "RoleInheritance" RENAME CONSTRAINT "RoleInheritance_impliedRoleId_fkey" TO "RoleInheritance_implied_role_id_fkey";
ALTER TABLE "RoleInheritance" RENAME CONSTRAINT "RoleInheritance_roleId_fkey" TO "RoleInheritance_role_id_fkey";
ALTER TABLE "User" RENAME CONSTRAINT "User_defaultCompanyId_fkey" TO "User_default_company_id_fkey";
ALTER TABLE "User" RENAME CONSTRAINT "User_partnerId_fkey" TO "User_partner_id_fkey";
ALTER TABLE "UserCompany" RENAME CONSTRAINT "UserCompany_companyId_fkey" TO "UserCompany_company_id_fkey";
ALTER TABLE "UserCompany" RENAME CONSTRAINT "UserCompany_userId_fkey" TO "UserCompany_user_id_fkey";
ALTER TABLE "UserRole" RENAME CONSTRAINT "UserRole_roleId_fkey" TO "UserRole_role_id_fkey";
ALTER TABLE "UserRole" RENAME CONSTRAINT "UserRole_userId_fkey" TO "UserRole_user_id_fkey";

ALTER INDEX "Company_parentId_idx" RENAME TO "Company_parent_id_idx";
ALTER INDEX "Company_partnerId_idx" RENAME TO "Company_partner_id_idx";
ALTER INDEX "CountryRegion_countryId_code_key" RENAME TO "CountryRegion_country_id_code_key";
ALTER INDEX "Partner_commercialPartnerId_idx" RENAME TO "Partner_commercial_partner_id_idx";
ALTER INDEX "Partner_companyId_idx" RENAME TO "Partner_company_id_idx";
ALTER INDEX "Partner_countryId_idx" RENAME TO "Partner_country_id_idx";
ALTER INDEX "Partner_parentId_idx" RENAME TO "Partner_parent_id_idx";
ALTER INDEX "Partner_regionId_idx" RENAME TO "Partner_region_id_idx";
ALTER INDEX "Partner_salespersonId_idx" RENAME TO "Partner_salesperson_id_idx";
ALTER INDEX "PartnerCategory_parentId_idx" RENAME TO "PartnerCategory_parent_id_idx";
ALTER INDEX "PartnerCategory_parentPath_idx" RENAME TO "PartnerCategory_parent_path_idx";
ALTER INDEX "PartnerCategoryMember_partnerId_categoryId_idx" RENAME TO "PartnerCategoryMember_partner_id_category_id_idx";
ALTER INDEX "RoleInheritance_impliedRoleId_roleId_idx" RENAME TO "RoleInheritance_implied_role_id_role_id_idx";
ALTER INDEX "User_defaultCompanyId_idx" RENAME TO "User_default_company_id_idx";
ALTER INDEX "User_partnerId_idx" RENAME TO "User_partner_id_idx";
ALTER INDEX "UserCompany_companyId_userId_idx" RENAME TO "UserCompany_company_id_user_id_idx";
ALTER INDEX "UserRole_roleId_userId_idx" RENAME TO "UserRole_role_id_user_id_idx";

-- Odoo's res.country code check; NOT VALID preserves pre-existing rewrite rows.
-- Repair or review invalid rows before validating this constraint separately.
ALTER TABLE "Country" ADD CONSTRAINT "Country_code_check"
  CHECK (length("code") = 2 AND upper("code") = "code") NOT VALID;

COMMIT;

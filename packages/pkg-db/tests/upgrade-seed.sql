-- Synthetic rows in the column names used before the snake_case migration.
INSERT INTO "Currency" ("id", "code", "symbol", "rounding", "fullName")
VALUES (101, 'TST', '$', 0.01, 'Test currency');
INSERT INTO "Country" ("id", "code", "name", "postalRequirement", "currencyId")
VALUES
  (101, 'VN', '{"en_US":"Test country"}', 'required', 101),
  (102, 'x', '{"en_US":"Legacy invalid code"}', 'optional', 101);
INSERT INTO "CountryRegion" ("id", "countryId", "code", "name")
VALUES (101, 101, 'TG', 'Test region');
INSERT INTO "PartnerIndustry" ("id", "name", "fullName", "active")
VALUES (101, '{"en_US":"Test industry"}', '{"en_US":"Full industry"}', true);
INSERT INTO "Partner" (
  "id", "name", "completeName", "type", "additionalIds", "postalCode",
  "commercialName", "countryId", "regionId", "industryId"
)
VALUES (
  101, 'Test partner', 'Test partner full', 'contact', '{"ref":"synthetic"}',
  '12345', 'Test commercial', 101, 101, 101
);
INSERT INTO "Company" ("id", "name", "partnerId", "currencyId")
VALUES (101, 'Test company', 101, 101);
UPDATE "Partner" SET "companyId" = 101, "commercialPartnerId" = 101 WHERE "id" = 101;
INSERT INTO "User" ("id", "login", "partnerId", "defaultCompanyId")
VALUES (101, 'synthetic-user', 101, 101);
UPDATE "Partner" SET "salespersonId" = 101 WHERE "id" = 101;
INSERT INTO "UserCompany" ("userId", "companyId") VALUES (101, 101);
INSERT INTO "Role" ("id", "name", "isShared")
VALUES (101, '{"en_US":"Test role"}', false), (102, '{"en_US":"Implied role"}', false);
INSERT INTO "UserRole" ("userId", "roleId") VALUES (101, 101);
INSERT INTO "RoleInheritance" ("roleId", "impliedRoleId") VALUES (101, 102);
INSERT INTO "PartnerCategory" ("id", "name", "parentPath")
VALUES (101, '{"en_US":"Test tag"}', '101/');
INSERT INTO "PartnerCategoryMember" ("categoryId", "partnerId") VALUES (101, 101);
INSERT INTO "CurrencyRate" ("id", "currencyId", "companyId", "effectiveDate", "rate")
VALUES (101, 101, NULL, '2026-01-01', 1.25), (102, 101, 101, '2026-01-01', 1.50);

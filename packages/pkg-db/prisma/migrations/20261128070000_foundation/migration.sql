-- CreateTable
CREATE TABLE "User" (
    "id" BIGSERIAL NOT NULL,
    "login" TEXT NOT NULL,
    "active" BOOLEAN DEFAULT true,
    "partnerId" BIGINT NOT NULL,
    "defaultCompanyId" BIGINT NOT NULL,
    "signature" TEXT,
    "isShared" BOOLEAN,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserCompany" (
    "userId" BIGINT NOT NULL,
    "companyId" BIGINT NOT NULL,

    CONSTRAINT "UserCompany_pkey" PRIMARY KEY ("userId","companyId")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "description" JSONB,
    "sequence" INTEGER,
    "isShared" BOOLEAN,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRole" (
    "userId" BIGINT NOT NULL,
    "roleId" BIGINT NOT NULL,

    CONSTRAINT "UserRole_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "RoleInheritance" (
    "roleId" BIGINT NOT NULL,
    "impliedRoleId" BIGINT NOT NULL,

    CONSTRAINT "RoleInheritance_pkey" PRIMARY KEY ("roleId","impliedRoleId")
);

-- CreateTable
CREATE TABLE "Country" (
    "id" BIGSERIAL NOT NULL,
    "code" VARCHAR(2) NOT NULL,
    "name" JSONB NOT NULL,
    "phoneCode" INTEGER,
    "namePosition" TEXT,
    "postalRequirement" TEXT NOT NULL,
    "taxLabel" JSONB,
    "addressFormat" TEXT,
    "stateRequired" BOOLEAN,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),
    "currencyId" BIGINT,

    CONSTRAINT "Country_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CountryRegion" (
    "id" BIGSERIAL NOT NULL,
    "countryId" BIGINT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),

    CONSTRAINT "CountryRegion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Currency" (
    "id" BIGSERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "isoNumeric" INTEGER,
    "fullName" TEXT,
    "decimalPlaces" INTEGER,
    "rounding" DECIMAL,
    "active" BOOLEAN,
    "position" TEXT,
    "unitLabel" JSONB,
    "subunitLabel" JSONB,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),

    CONSTRAINT "Currency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurrencyRate" (
    "id" BIGSERIAL NOT NULL,
    "currencyId" BIGINT NOT NULL,
    "companyId" BIGINT,
    "effectiveDate" DATE NOT NULL,
    "rate" DECIMAL,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),

    CONSTRAINT "CurrencyRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Company" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN DEFAULT true,
    "partnerId" BIGINT NOT NULL,
    "currencyId" BIGINT NOT NULL,
    "parentId" BIGINT,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Partner" (
    "id" BIGSERIAL NOT NULL,
    "name" TEXT,
    "completeName" TEXT,
    "type" TEXT DEFAULT 'contact',
    "reference" TEXT,
    "active" BOOLEAN DEFAULT true,
    "isCompany" BOOLEAN,
    "isEmployee" BOOLEAN,
    "isShared" BOOLEAN,
    "language" TEXT,
    "timezone" TEXT,
    "taxIdentifier" TEXT,
    "additionalIds" JSONB,
    "barcode" JSONB,
    "notes" TEXT,
    "jobTitle" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "street" TEXT,
    "street2" TEXT,
    "postalCode" TEXT,
    "city" TEXT,
    "latitude" DECIMAL,
    "longitude" DECIMAL,
    "commercialName" TEXT,
    "color" INTEGER,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),
    "companyId" BIGINT,
    "parentId" BIGINT,
    "commercialPartnerId" BIGINT,
    "countryId" BIGINT,
    "regionId" BIGINT,
    "salespersonId" BIGINT,

    CONSTRAINT "Partner_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_login_key" ON "User"("login");

-- CreateIndex
CREATE INDEX "User_partnerId_idx" ON "User"("partnerId");

-- CreateIndex
CREATE INDEX "User_defaultCompanyId_idx" ON "User"("defaultCompanyId");

-- CreateIndex
CREATE INDEX "UserCompany_companyId_userId_idx" ON "UserCompany"("companyId", "userId");

-- CreateIndex
CREATE INDEX "UserRole_roleId_userId_idx" ON "UserRole"("roleId", "userId");

-- CreateIndex
CREATE INDEX "RoleInheritance_impliedRoleId_roleId_idx" ON "RoleInheritance"("impliedRoleId", "roleId");

-- CreateIndex
CREATE UNIQUE INDEX "Country_code_key" ON "Country"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Country_name_key" ON "Country"("name");

-- CreateIndex
CREATE UNIQUE INDEX "CountryRegion_countryId_code_key" ON "CountryRegion"("countryId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Currency_code_key" ON "Currency"("code");

-- CreateIndex
-- Preserve Odoo's uniqueness for global rates, where companyId is NULL.
CREATE UNIQUE INDEX "CurrencyRate_scope_date_key" ON "CurrencyRate"("currencyId", "companyId", "effectiveDate") NULLS NOT DISTINCT;

-- CreateIndex
CREATE UNIQUE INDEX "Company_name_key" ON "Company"("name");

-- CreateIndex
CREATE INDEX "Company_partnerId_idx" ON "Company"("partnerId");

-- CreateIndex
CREATE INDEX "Company_parentId_idx" ON "Company"("parentId");

-- CreateIndex
CREATE INDEX "Partner_companyId_idx" ON "Partner"("companyId");

-- CreateIndex
CREATE INDEX "Partner_parentId_idx" ON "Partner"("parentId");

-- CreateIndex
CREATE INDEX "Partner_commercialPartnerId_idx" ON "Partner"("commercialPartnerId");

-- CreateIndex
CREATE INDEX "Partner_countryId_idx" ON "Partner"("countryId");

-- CreateIndex
CREATE INDEX "Partner_regionId_idx" ON "Partner"("regionId");

-- CreateIndex
CREATE INDEX "Partner_salespersonId_idx" ON "Partner"("salespersonId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_defaultCompanyId_fkey" FOREIGN KEY ("defaultCompanyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "UserCompany" ADD CONSTRAINT "UserCompany_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "UserCompany" ADD CONSTRAINT "UserCompany_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "RoleInheritance" ADD CONSTRAINT "RoleInheritance_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "RoleInheritance" ADD CONSTRAINT "RoleInheritance_impliedRoleId_fkey" FOREIGN KEY ("impliedRoleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Country" ADD CONSTRAINT "Country_currencyId_fkey" FOREIGN KEY ("currencyId") REFERENCES "Currency"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CountryRegion" ADD CONSTRAINT "CountryRegion_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CurrencyRate" ADD CONSTRAINT "CurrencyRate_currencyId_fkey" FOREIGN KEY ("currencyId") REFERENCES "Currency"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CurrencyRate" ADD CONSTRAINT "CurrencyRate_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_currencyId_fkey" FOREIGN KEY ("currencyId") REFERENCES "Currency"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_commercialPartnerId_fkey" FOREIGN KEY ("commercialPartnerId") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "CountryRegion"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_salespersonId_fkey" FOREIGN KEY ("salespersonId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- Prisma schema does not express these PostgreSQL checks.
ALTER TABLE "Currency" ADD CONSTRAINT "Currency_rounding_positive"
  CHECK ("rounding" > 0);
ALTER TABLE "CurrencyRate" ADD CONSTRAINT "CurrencyRate_rate_positive"
  CHECK ("rate" > 0);
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_contact_name"
  CHECK (("type" = 'contact' AND "name" IS NOT NULL) OR "type" <> 'contact');

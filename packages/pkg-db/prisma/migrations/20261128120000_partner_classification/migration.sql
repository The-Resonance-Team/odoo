-- AlterTable
ALTER TABLE "Partner" ADD COLUMN     "industryId" BIGINT;

-- CreateTable
CREATE TABLE "PartnerCategory" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB NOT NULL,
    "color" INTEGER,
    "active" BOOLEAN,
    "parentPath" TEXT,
    "parentId" BIGINT,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),

    CONSTRAINT "PartnerCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerCategoryMember" (
    "categoryId" BIGINT NOT NULL,
    "partnerId" BIGINT NOT NULL,

    CONSTRAINT "PartnerCategoryMember_pkey" PRIMARY KEY ("categoryId","partnerId")
);

-- CreateTable
CREATE TABLE "PartnerIndustry" (
    "id" BIGSERIAL NOT NULL,
    "name" JSONB,
    "fullName" JSONB,
    "active" BOOLEAN,
    "createdAt" TIMESTAMP(6),
    "updatedAt" TIMESTAMP(6),

    CONSTRAINT "PartnerIndustry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PartnerCategory_parentId_idx" ON "PartnerCategory"("parentId");

-- CreateIndex
CREATE INDEX "PartnerCategory_parentPath_idx" ON "PartnerCategory"("parentPath");

-- CreateIndex
CREATE INDEX "PartnerCategoryMember_partnerId_categoryId_idx" ON "PartnerCategoryMember"("partnerId", "categoryId");

-- AddForeignKey
ALTER TABLE "Partner" ADD CONSTRAINT "Partner_industryId_fkey" FOREIGN KEY ("industryId") REFERENCES "PartnerIndustry"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerCategory" ADD CONSTRAINT "PartnerCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "PartnerCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerCategoryMember" ADD CONSTRAINT "PartnerCategoryMember_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PartnerCategory"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PartnerCategoryMember" ADD CONSTRAINT "PartnerCategoryMember_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

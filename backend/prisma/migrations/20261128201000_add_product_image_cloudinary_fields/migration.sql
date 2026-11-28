-- AlterTable
ALTER TABLE "ProductImage" ADD COLUMN "publicId" TEXT,
ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "ProductImage_publicId_idx" ON "ProductImage"("publicId");

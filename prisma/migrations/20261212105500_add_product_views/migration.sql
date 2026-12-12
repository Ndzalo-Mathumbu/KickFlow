-- CreateTable
CREATE TABLE IF NOT EXISTS "ProductView" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "userId" INTEGER,
    "viewerKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProductView_productId_createdAt_idx" ON "ProductView"("productId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProductView_productId_viewerKey_createdAt_idx" ON "ProductView"("productId", "viewerKey", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProductView_viewerKey_createdAt_idx" ON "ProductView"("viewerKey", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProductView_createdAt_idx" ON "ProductView"("createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CartItems_createdAt_idx" ON "CartItems"("createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WishlistItem_createdAt_idx" ON "WishlistItem"("createdAt");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "ProductView" ADD CONSTRAINT "ProductView_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "ProductView" ADD CONSTRAINT "ProductView_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

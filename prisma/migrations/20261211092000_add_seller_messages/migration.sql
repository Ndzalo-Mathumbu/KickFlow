-- CreateTable
CREATE TABLE IF NOT EXISTS "SellerMessage" (
    "id" SERIAL NOT NULL,
    "listingId" INTEGER NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "buyerId" INTEGER NOT NULL,
    "senderId" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SellerMessage_listingId_buyerId_createdAt_idx" ON "SellerMessage"("listingId", "buyerId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SellerMessage_sellerId_createdAt_idx" ON "SellerMessage"("sellerId", "createdAt");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "SellerMessage" ADD CONSTRAINT "SellerMessage_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SellerMessage" ADD CONSTRAINT "SellerMessage_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SellerMessage" ADD CONSTRAINT "SellerMessage_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SellerMessage" ADD CONSTRAINT "SellerMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

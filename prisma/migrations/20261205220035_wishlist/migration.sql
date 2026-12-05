-- CreateTable
CREATE TABLE "WishlistItem" (
    "userId" UUID NOT NULL,
    "gigId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WishlistItem_pkey" PRIMARY KEY ("userId","gigId")
);

-- CreateIndex
CREATE INDEX "WishlistItem_gigId_idx" ON "WishlistItem"("gigId");

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_gigId_fkey" FOREIGN KEY ("gigId") REFERENCES "Gig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Like every app table (#171): only the API (the service role) reads and writes it
ALTER TABLE "WishlistItem" ENABLE ROW LEVEL SECURITY;

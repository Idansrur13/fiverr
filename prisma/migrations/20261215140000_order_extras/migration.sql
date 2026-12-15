CREATE TABLE "GigExtra" (
    "id" UUID NOT NULL,
    "gigId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "extraDays" INTEGER NOT NULL,

    CONSTRAINT "GigExtra_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Order"
ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "extras" JSONB NOT NULL DEFAULT '[]';

CREATE INDEX "GigExtra_gigId_idx" ON "GigExtra"("gigId");

ALTER TABLE "GigExtra"
ADD CONSTRAINT "GigExtra_gigId_fkey"
FOREIGN KEY ("gigId") REFERENCES "Gig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GigExtra" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "Order"
ADD COLUMN "requirements" TEXT,
ADD COLUMN "requirementFiles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "requirementsAt" TIMESTAMP(3);

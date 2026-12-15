ALTER TABLE "Order" ADD COLUMN "startedAt" TIMESTAMP(3),
ADD COLUMN "completedAt" TIMESTAMP(3),
ADD COLUMN "cancelledAt" TIMESTAMP(3);

UPDATE "Order" SET "startedAt" = "updatedAt" WHERE "status" = 'IN_PROGRESS';

UPDATE "Order" SET "startedAt" = "createdAt" WHERE "status" IN ('DELIVERED', 'COMPLETED');

UPDATE "Order" AS o
SET "completedAt" = COALESCE(
  (SELECT r."createdAt" FROM "Review" AS r WHERE r."orderId" = o."id"),
  o."updatedAt"
)
WHERE o."status" = 'COMPLETED';

UPDATE "Order" SET "cancelledAt" = "updatedAt" WHERE "status" = 'CANCELLED';

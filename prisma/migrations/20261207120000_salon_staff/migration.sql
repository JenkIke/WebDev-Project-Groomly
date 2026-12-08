-- AlterTable
ALTER TABLE "User" ADD COLUMN     "salonOwnerId" UUID;

-- CreateIndex
CREATE INDEX "User_salonOwnerId_idx" ON "User"("salonOwnerId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_salonOwnerId_fkey" FOREIGN KEY ("salonOwnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Every account that exists before this migration owns its own data, so it
-- is a salon owner (ADMIN). Employees (STAFF) are added by an owner later.
UPDATE "User" SET "role" = 'ADMIN' WHERE "salonOwnerId" IS NULL;

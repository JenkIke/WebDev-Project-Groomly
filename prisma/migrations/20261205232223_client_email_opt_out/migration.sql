-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "emailOptOut" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "emailOptOutAt" TIMESTAMP(3);

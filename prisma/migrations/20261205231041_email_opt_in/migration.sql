-- AlterTable
ALTER TABLE "User" ADD COLUMN     "clientRemindersEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "scheduleEmailsEnabled" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "phoneCountryCode" TEXT NOT NULL DEFAULT '1';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "businessPhoneCountryCode" TEXT NOT NULL DEFAULT '1',
ADD COLUMN     "businessPostalCode" TEXT,
ADD COLUMN     "emailHeading" TEXT,
ADD COLUMN     "emailLabelGroomer" TEXT,
ADD COLUMN     "emailLabelServices" TEXT,
ADD COLUMN     "emailLabelWhen" TEXT;

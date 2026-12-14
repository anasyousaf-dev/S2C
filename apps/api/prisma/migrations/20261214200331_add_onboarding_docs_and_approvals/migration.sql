-- AlterTable
ALTER TABLE "RiderProfile" ADD COLUMN     "cnicBackPath" TEXT,
ADD COLUMN     "cnicFrontPath" TEXT,
ADD COLUMN     "cnicRejectionReason" TEXT,
ADD COLUMN     "licenceNumber" TEXT,
ADD COLUMN     "licencePhotoPath" TEXT,
ADD COLUMN     "licenceRejectionReason" TEXT,
ADD COLUMN     "payoutAccountNumber" TEXT,
ADD COLUMN     "payoutAccountTitle" TEXT,
ADD COLUMN     "payoutMethod" TEXT,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "vehiclePhotoPath" TEXT,
ADD COLUMN     "vehicleRejectionReason" TEXT;

-- AlterTable
ALTER TABLE "SellerProfile" ADD COLUMN     "rejectionReason" TEXT;

-- Add tax configuration fields to companies table
ALTER TABLE `companies` ADD COLUMN `taxCountry` VARCHAR(191) NULL;
ALTER TABLE `companies` ADD COLUMN `taxState` VARCHAR(191) NULL;
ALTER TABLE `companies` ADD COLUMN `isVatRegistered` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `companies` ADD COLUMN `taxRegistrationNumber` VARCHAR(191) NULL;
ALTER TABLE `companies` ADD COLUMN `taxRateDefault` DECIMAL(5,2) NULL;
ALTER TABLE `companies` ADD COLUMN `taxType` VARCHAR(191) NULL;
ALTER TABLE `companies` ADD COLUMN `taxCurrency` VARCHAR(191) NULL;
ALTER TABLE `companies` ADD COLUMN `invoiceNote` TEXT NULL;

-- AddCompanyPreferences
-- Add timezone, dateFormat, currency, and language fields to companies table

ALTER TABLE `companies` ADD COLUMN `timezone` VARCHAR(191) NULL DEFAULT 'America/New_York';
ALTER TABLE `companies` ADD COLUMN `dateFormat` VARCHAR(191) NULL DEFAULT 'MM/DD/YYYY';
ALTER TABLE `companies` ADD COLUMN `currency` VARCHAR(191) NULL DEFAULT 'USD';
ALTER TABLE `companies` ADD COLUMN `language` VARCHAR(191) NULL DEFAULT 'en';

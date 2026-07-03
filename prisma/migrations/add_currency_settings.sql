-- Add currency settings table
CREATE TABLE `company_currency_settings` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `currency` VARCHAR(191) NOT NULL DEFAULT 'INR',
  `currencySymbol` VARCHAR(191) NOT NULL DEFAULT '₹',
  `currencyName` VARCHAR(191) NOT NULL DEFAULT 'Indian Rupee',
  `decimalPlaces` INT NOT NULL DEFAULT 2,
  `thousandSeparator` VARCHAR(191) NOT NULL DEFAULT ',',
  `decimalSeparator` VARCHAR(191) NOT NULL DEFAULT '.',
  `symbolPosition` VARCHAR(191) NOT NULL DEFAULT 'before',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `company_currency_settings_companyId_key` (`companyId`),
  CONSTRAINT `company_currency_settings_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Initialize default currency settings for existing companies
INSERT INTO `company_currency_settings` (`id`, `companyId`, `currency`, `currencySymbol`, `currencyName`, `decimalPlaces`, `thousandSeparator`, `decimalSeparator`, `symbolPosition`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('curr_', `id`) as `id`,
  `id` as `companyId`,
  'INR' as `currency`,
  '₹' as `currencySymbol`,
  'Indian Rupee' as `currencyName`,
  2 as `decimalPlaces`,
  ',' as `thousandSeparator`,
  '.' as `decimalSeparator`,
  'before' as `symbolPosition`,
  NOW() as `createdAt`,
  NOW() as `updatedAt`
FROM `companies`;

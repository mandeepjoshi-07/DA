-- Migration: Add Statutory Compliance Tables
-- Description: Adds tables for GST Registration, GST Classification, Company Statutory Details (PAN/CIN), and Payroll Voucher Types

-- Create statutory_masters table
CREATE TABLE IF NOT EXISTS `statutory_masters` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `masterType` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NULL,
  `description` TEXT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `config` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `statutory_masters_companyId_idx` (`companyId`),
  INDEX `statutory_masters_masterType_idx` (`masterType`),
  INDEX `statutory_masters_isActive_idx` (`isActive`),
  CONSTRAINT `statutory_masters_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create company_statutory_details table
CREATE TABLE IF NOT EXISTS `company_statutory_details` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `panNumber` VARCHAR(191) NULL,
  `cinNumber` VARCHAR(191) NULL,
  `gstin` VARCHAR(191) NULL,
  `gstRegistrationDate` DATETIME(3) NULL,
  `gstStatus` VARCHAR(191) NULL,
  `gstJurisdiction` VARCHAR(191) NULL,
  `gstBusinessType` VARCHAR(191) NULL,
  `gstTaxLiability` VARCHAR(191) NULL,
  `additionalGstDetails` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `company_statutory_details_companyId_key` (`companyId`),
  INDEX `company_statutory_details_companyId_idx` (`companyId`),
  INDEX `company_statutory_details_gstin_idx` (`gstin`),
  INDEX `company_statutory_details_panNumber_idx` (`panNumber`),
  CONSTRAINT `company_statutory_details_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create payroll_voucher_types table
CREATE TABLE IF NOT EXISTS `payroll_voucher_types` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NULL,
  `description` TEXT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `config` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `payroll_voucher_types_companyId_code_key` (`companyId`, `code`),
  INDEX `payroll_voucher_types_companyId_idx` (`companyId`),
  INDEX `payroll_voucher_types_isActive_idx` (`isActive`),
  CONSTRAINT `payroll_voucher_types_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


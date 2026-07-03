-- Migration: Add Accounting Tables (Phase 1 & Phase 2)
-- Date: 2025-02-01
-- Description: Create all accounting tables for Chart of Accounts, Ledgers, Vouchers, and Financial Years

-- ============================================
-- Phase 1: Core Accounting Tables
-- ============================================

-- 1. Account Groups Table
CREATE TABLE IF NOT EXISTS `account_groups` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NULL,
  `type` VARCHAR(191) NOT NULL,
  `parentId` VARCHAR(191) NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `isSystem` BOOLEAN NOT NULL DEFAULT FALSE,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `account_groups_companyId_idx` (`companyId`),
  INDEX `account_groups_type_idx` (`type`),
  INDEX `account_groups_parentId_idx` (`parentId`),
  CONSTRAINT `account_groups_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `account_groups_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `account_groups`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Account Heads Table
CREATE TABLE IF NOT EXISTS `account_heads` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NULL,
  `accountGroupId` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `accountType` VARCHAR(191) NOT NULL,
  `openingBalance` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `openingBalanceType` VARCHAR(191) NOT NULL DEFAULT 'debit',
  `isSystem` BOOLEAN NOT NULL DEFAULT FALSE,
  `isActive` BOOLEAN NOT NULL DEFAULT TRUE,
  `notes` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `account_heads_code_companyId_key` (`code`, `companyId`),
  INDEX `account_heads_companyId_idx` (`companyId`),
  INDEX `account_heads_accountGroupId_idx` (`accountGroupId`),
  INDEX `account_heads_isActive_idx` (`isActive`),
  CONSTRAINT `account_heads_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `account_heads_accountGroupId_fkey` FOREIGN KEY (`accountGroupId`) REFERENCES `account_groups`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Ledgers Table
CREATE TABLE IF NOT EXISTS `ledgers` (
  `id` VARCHAR(191) NOT NULL,
  `accountHeadId` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `openingBalance` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `openingBalanceType` VARCHAR(191) NOT NULL DEFAULT 'debit',
  `isActive` BOOLEAN NOT NULL DEFAULT TRUE,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `ledgers_accountHeadId_key` (`accountHeadId`),
  INDEX `ledgers_companyId_idx` (`companyId`),
  CONSTRAINT `ledgers_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ledgers_accountHeadId_fkey` FOREIGN KEY (`accountHeadId`) REFERENCES `account_heads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 4. Vouchers Table
CREATE TABLE IF NOT EXISTS `vouchers` (
  `id` VARCHAR(191) NOT NULL,
  `voucherNumber` VARCHAR(191) NOT NULL,
  `voucherType` VARCHAR(191) NOT NULL,
  `date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `referenceNo` VARCHAR(191) NULL,
  `narration` TEXT NULL,
  `totalAmount` DECIMAL(15, 2) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `createdById` VARCHAR(191) NOT NULL,
  `approvedById` VARCHAR(191) NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'draft',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `vouchers_voucherNumber_companyId_key` (`voucherNumber`, `companyId`),
  INDEX `vouchers_companyId_idx` (`companyId`),
  INDEX `vouchers_voucherType_idx` (`voucherType`),
  INDEX `vouchers_date_idx` (`date`),
  INDEX `vouchers_status_idx` (`status`),
  INDEX `vouchers_createdById_idx` (`createdById`),
  CONSTRAINT `vouchers_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `vouchers_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `vouchers_approvedById_fkey` FOREIGN KEY (`approvedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 5. Voucher Entries Table
CREATE TABLE IF NOT EXISTS `voucher_entries` (
  `id` VARCHAR(191) NOT NULL,
  `voucherId` VARCHAR(191) NOT NULL,
  `accountHeadId` VARCHAR(191) NOT NULL,
  `entryType` VARCHAR(191) NOT NULL,
  `amount` DECIMAL(15, 2) NOT NULL,
  `narration` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `voucher_entries_voucherId_idx` (`voucherId`),
  INDEX `voucher_entries_accountHeadId_idx` (`accountHeadId`),
  CONSTRAINT `voucher_entries_voucherId_fkey` FOREIGN KEY (`voucherId`) REFERENCES `vouchers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `voucher_entries_accountHeadId_fkey` FOREIGN KEY (`accountHeadId`) REFERENCES `account_heads`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 6. Voucher Attachments Table
CREATE TABLE IF NOT EXISTS `voucher_attachments` (
  `id` VARCHAR(191) NOT NULL,
  `voucherId` VARCHAR(191) NOT NULL,
  `fileName` VARCHAR(191) NOT NULL,
  `filePath` VARCHAR(191) NOT NULL,
  `fileType` VARCHAR(191) NULL,
  `fileSize` INT NULL,
  `uploadedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `voucher_attachments_voucherId_idx` (`voucherId`),
  CONSTRAINT `voucher_attachments_voucherId_fkey` FOREIGN KEY (`voucherId`) REFERENCES `vouchers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================
-- Phase 2: Financial Year Table
-- ============================================

-- 7. Financial Years Table
CREATE TABLE IF NOT EXISTS `financial_years` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `startDate` DATETIME(3) NOT NULL,
  `endDate` DATETIME(3) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT FALSE,
  `isLocked` BOOLEAN NOT NULL DEFAULT FALSE,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `financial_years_companyId_name_key` (`companyId`, `name`),
  INDEX `financial_years_companyId_idx` (`companyId`),
  INDEX `financial_years_isActive_idx` (`isActive`),
  CONSTRAINT `financial_years_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


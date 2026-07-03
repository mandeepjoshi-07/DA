-- Migration: Add Banking, Reconciliation, and Cost Center tables
-- Date: 2025-02-01

-- Create cost_centers table
CREATE TABLE `cost_centers` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `cost_centers_companyId_idx` (`companyId`),
  CONSTRAINT `cost_centers_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Create bank_accounts table
CREATE TABLE `bank_accounts` (
  `id` VARCHAR(191) NOT NULL,
  `accountName` VARCHAR(191) NOT NULL,
  `accountNumber` VARCHAR(191) NOT NULL,
  `bankName` VARCHAR(191) NOT NULL,
  `ifscCode` VARCHAR(191) NULL,
  `branch` VARCHAR(191) NULL,
  `accountHeadId` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `openingBalance` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `bank_accounts_companyId_idx` (`companyId`),
  INDEX `bank_accounts_accountHeadId_idx` (`accountHeadId`),
  CONSTRAINT `bank_accounts_accountHeadId_fkey` FOREIGN KEY (`accountHeadId`) REFERENCES `account_heads`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `bank_accounts_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Create bank_transactions table
CREATE TABLE `bank_transactions` (
  `id` VARCHAR(191) NOT NULL,
  `bankAccountId` VARCHAR(191) NOT NULL,
  `transactionDate` DATETIME(3) NOT NULL,
  `description` VARCHAR(191) NOT NULL,
  `amount` DECIMAL(15, 2) NOT NULL,
  `type` VARCHAR(191) NOT NULL,
  `referenceNo` VARCHAR(191) NULL,
  `balance` DECIMAL(15, 2) NULL,
  `isReconciled` BOOLEAN NOT NULL DEFAULT false,
  `voucherId` VARCHAR(191) NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `bank_transactions_bankAccountId_idx` (`bankAccountId`),
  INDEX `bank_transactions_voucherId_idx` (`voucherId`),
  INDEX `bank_transactions_isReconciled_idx` (`isReconciled`),
  INDEX `bank_transactions_transactionDate_idx` (`transactionDate`),
  CONSTRAINT `bank_transactions_bankAccountId_fkey` FOREIGN KEY (`bankAccountId`) REFERENCES `bank_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `bank_transactions_voucherId_fkey` FOREIGN KEY (`voucherId`) REFERENCES `vouchers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `bank_transactions_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Create bank_reconciliations table
CREATE TABLE `bank_reconciliations` (
  `id` VARCHAR(191) NOT NULL,
  `bankAccountId` VARCHAR(191) NOT NULL,
  `statementDate` DATETIME(3) NOT NULL,
  `openingBalance` DECIMAL(15, 2) NOT NULL,
  `closingBalance` DECIMAL(15, 2) NOT NULL,
  `bookBalance` DECIMAL(15, 2) NOT NULL,
  `difference` DECIMAL(15, 2) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `createdById` VARCHAR(191) NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'draft',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `bank_reconciliations_bankAccountId_idx` (`bankAccountId`),
  INDEX `bank_reconciliations_companyId_idx` (`companyId`),
  INDEX `bank_reconciliations_status_idx` (`status`),
  CONSTRAINT `bank_reconciliations_bankAccountId_fkey` FOREIGN KEY (`bankAccountId`) REFERENCES `bank_accounts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `bank_reconciliations_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `bank_reconciliations_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Add costCenterId to voucher_entries table (after cost_centers table is created)
ALTER TABLE `voucher_entries` 
ADD COLUMN `costCenterId` VARCHAR(191) NULL,
ADD INDEX `voucher_entries_costCenterId_idx` (`costCenterId`),
ADD CONSTRAINT `voucher_entries_costCenterId_fkey` FOREIGN KEY (`costCenterId`) REFERENCES `cost_centers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


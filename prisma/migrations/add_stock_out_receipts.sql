-- Add Stock Out Receipts Table
-- This migration creates the stock_out_receipts table for storing receipt/proof files for Stock Out entries

-- Create stock_out_receipts table
CREATE TABLE IF NOT EXISTS `stock_out_receipts` (
    `id` VARCHAR(191) NOT NULL,
    `stockOutId` VARCHAR(191) NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `originalName` VARCHAR(191) NOT NULL,
    `fileType` VARCHAR(191) NOT NULL,
    `fileSize` INTEGER NOT NULL,
    `filePath` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `uploadedById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `stock_out_receipts_stockOutId_idx`(`stockOutId`),
    INDEX `stock_out_receipts_companyId_idx`(`companyId`),
    INDEX `stock_out_receipts_uploadedById_idx`(`uploadedById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Add foreign key constraints
ALTER TABLE `stock_out_receipts` 
    ADD CONSTRAINT `stock_out_receipts_stockOutId_fkey` 
    FOREIGN KEY (`stockOutId`) REFERENCES `stock_outs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `stock_out_receipts` 
    ADD CONSTRAINT `stock_out_receipts_companyId_fkey` 
    FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `stock_out_receipts` 
    ADD CONSTRAINT `stock_out_receipts_uploadedById_fkey` 
    FOREIGN KEY (`uploadedById`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


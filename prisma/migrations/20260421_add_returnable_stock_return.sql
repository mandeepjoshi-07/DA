-- Migration: Add StockReturn, StockReturnItem tables
-- Database: MySQL / MariaDB (utf8mb4_unicode_ci)

-- ─────────────────────────────────────────────
-- 1. stock_returns (no FKs inline)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `stock_returns` (
  `id`           VARCHAR(191)  NOT NULL,
  `projectId`    VARCHAR(191)  NOT NULL,
  `companyId`    VARCHAR(191)  NOT NULL,
  `returnedById` VARCHAR(191)  NOT NULL,
  `returnedAt`   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `notes`        TEXT          NULL,
  `createdAt`    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `stock_returns_projectId_idx`    (`projectId`),
  INDEX `stock_returns_companyId_idx`    (`companyId`),
  INDEX `stock_returns_returnedById_idx` (`returnedById`),
  INDEX `stock_returns_returnedAt_idx`   (`returnedAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add FKs for stock_returns separately
ALTER TABLE `stock_returns`
  ADD CONSTRAINT `stock_returns_projectId_fkey`
    FOREIGN KEY (`projectId`) REFERENCES `projects` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `stock_returns`
  ADD CONSTRAINT `stock_returns_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `stock_returns`
  ADD CONSTRAINT `stock_returns_returnedById_fkey`
    FOREIGN KEY (`returnedById`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─────────────────────────────────────────────
-- 2. stock_return_items (no FKs inline)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `stock_return_items` (
  `id`             VARCHAR(191)  NOT NULL,
  `stockReturnId`  VARCHAR(191)  NOT NULL,
  `stockOutItemId` VARCHAR(191)  NOT NULL,
  `inventoryId`    VARCHAR(191)  NOT NULL,
  `quantity`       INT           NOT NULL,
  `condition`      VARCHAR(191)  NOT NULL DEFAULT 'good',
  `remarks`        TEXT          NULL,
  `companyId`      VARCHAR(191)  NOT NULL,
  `createdAt`      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`      DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `stock_return_items_stockReturnId_idx`  (`stockReturnId`),
  INDEX `stock_return_items_stockOutItemId_idx` (`stockOutItemId`),
  INDEX `stock_return_items_inventoryId_idx`    (`inventoryId`),
  INDEX `stock_return_items_companyId_idx`      (`companyId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add FKs for stock_return_items one by one
ALTER TABLE `stock_return_items`
  ADD CONSTRAINT `stock_return_items_stockReturnId_fkey`
    FOREIGN KEY (`stockReturnId`) REFERENCES `stock_returns` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `stock_return_items`
  ADD CONSTRAINT `stock_return_items_stockOutItemId_fkey`
    FOREIGN KEY (`stockOutItemId`) REFERENCES `stock_out_items` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `stock_return_items`
  ADD CONSTRAINT `stock_return_items_inventoryId_fkey`
    FOREIGN KEY (`inventoryId`) REFERENCES `inventory` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `stock_return_items`
  ADD CONSTRAINT `stock_return_items_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

SELECT 'Migration completed successfully' AS status;

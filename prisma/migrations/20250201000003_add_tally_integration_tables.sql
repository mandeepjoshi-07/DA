-- Migration: Add Tally Integration Tables (Phase 5)
-- Date: 2025-02-01
-- Description: Create Tally integration tables for connections, syncs, and mappings

-- ============================================
-- Tally Integration Tables
-- ============================================

-- 1. Tally Connections Table
CREATE TABLE IF NOT EXISTS `tally_connections` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `connectionType` VARCHAR(191) NOT NULL,
  `connectionName` VARCHAR(191) NOT NULL,
  `host` VARCHAR(191) NULL,
  `port` INT NULL,
  `database` VARCHAR(191) NULL,
  `username` VARCHAR(191) NULL,
  `password` VARCHAR(191) NULL,
  `filePath` VARCHAR(191) NULL,
  `config` JSON NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT TRUE,
  `lastConnectedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `tally_connections_companyId_idx` (`companyId`),
  INDEX `tally_connections_isActive_idx` (`isActive`),
  CONSTRAINT `tally_connections_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Tally Syncs Table
CREATE TABLE IF NOT EXISTS `tally_syncs` (
  `id` VARCHAR(191) NOT NULL,
  `connectionId` VARCHAR(191) NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `syncType` VARCHAR(191) NOT NULL,
  `direction` VARCHAR(191) NOT NULL,
  `status` VARCHAR(191) NOT NULL,
  `recordsSynced` INT NOT NULL DEFAULT 0,
  `totalRecords` INT NOT NULL DEFAULT 0,
  `errorMessage` TEXT NULL,
  `syncDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `lastSyncDate` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `tally_syncs_companyId_idx` (`companyId`),
  INDEX `tally_syncs_connectionId_idx` (`connectionId`),
  INDEX `tally_syncs_status_idx` (`status`),
  INDEX `tally_syncs_syncDate_idx` (`syncDate`),
  CONSTRAINT `tally_syncs_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `tally_syncs_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `tally_connections`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Tally Mappings Table
CREATE TABLE IF NOT EXISTS `tally_mappings` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `entityType` VARCHAR(191) NOT NULL,
  `entityId` VARCHAR(191) NOT NULL,
  `tallyName` VARCHAR(191) NOT NULL,
  `tallyGuid` VARCHAR(191) NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT TRUE,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `tally_mappings_companyId_entityType_entityId_key` (`companyId`, `entityType`, `entityId`),
  INDEX `tally_mappings_companyId_idx` (`companyId`),
  INDEX `tally_mappings_entityType_idx` (`entityType`),
  CONSTRAINT `tally_mappings_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


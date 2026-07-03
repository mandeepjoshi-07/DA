-- Create clients table
CREATE TABLE `clients` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `createdByUserId` VARCHAR(191) NOT NULL,
  `updatedByUserId` VARCHAR(191) NULL,
  `name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NULL,
  `phone` VARCHAR(100) NULL,
  `companyName` VARCHAR(255) NULL,
  `address` TEXT NULL,
  `notes` LONGTEXT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `deletedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `clients_companyId_idx` (`companyId`),
  INDEX `clients_companyId_email_idx` (`companyId`, `email`),
  INDEX `clients_companyId_name_idx` (`companyId`, `name`),
  INDEX `clients_companyId_isActive_idx` (`companyId`, `isActive`),
  INDEX `clients_companyId_deletedAt_idx` (`companyId`, `deletedAt`),
  CONSTRAINT `clients_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE,
  CONSTRAINT `clients_createdByUserId_fkey` FOREIGN KEY (`createdByUserId`) REFERENCES `users` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `clients_updatedByUserId_fkey` FOREIGN KEY (`updatedByUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


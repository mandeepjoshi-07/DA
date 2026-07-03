-- CreateTable
CREATE TABLE `item_maintenances` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NULL,
    `noEndDate` BOOLEAN NOT NULL DEFAULT false,
    `tasks` JSON NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `priority` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `maintenanceRecordId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,

    INDEX `item_maintenances_maintenanceRecordId_idx`(`maintenanceRecordId`),
    INDEX `item_maintenances_companyId_idx`(`companyId`),
    INDEX `item_maintenances_startDate_idx`(`startDate`),
    INDEX `item_maintenances_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `item_maintenances` ADD CONSTRAINT `item_maintenances_maintenanceRecordId_fkey` FOREIGN KEY (`maintenanceRecordId`) REFERENCES `maintenance_records`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `item_maintenances` ADD CONSTRAINT `item_maintenances_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;


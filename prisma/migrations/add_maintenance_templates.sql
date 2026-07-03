-- Create maintenance_templates table
-- Note: companyId can be NULL for master templates (shared across all companies)
CREATE TABLE IF NOT EXISTS `maintenance_templates` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `frequency` VARCHAR(191) NOT NULL,
    `frequencyDays` INT NULL,
    `tasks` TEXT NULL,
    `estimatedDuration` INT NULL,
    `priority` VARCHAR(191) NOT NULL DEFAULT 'medium',
    `type` VARCHAR(191) NOT NULL DEFAULT 'preventive',
    `companyId` VARCHAR(191) NULL,
    `createdBy` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `maintenance_templates_companyId_idx`(`companyId`),
    INDEX `maintenance_templates_createdBy_idx`(`createdBy`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Add maintenanceTemplateId to inventory_items table
ALTER TABLE `inventory_items` ADD COLUMN `maintenanceTemplateId` VARCHAR(191) NULL;

-- Add indexes for maintenanceTemplateId
CREATE INDEX `inventory_items_maintenanceTemplateId_idx` ON `inventory_items`(`maintenanceTemplateId`);

-- Add inventoryItemId and maintenanceTemplateId to maintenance_records table
ALTER TABLE `maintenance_records` ADD COLUMN `inventoryItemId` VARCHAR(191) NULL;
ALTER TABLE `maintenance_records` ADD COLUMN `maintenanceTemplateId` VARCHAR(191) NULL;

-- Add indexes for new fields in maintenance_records
CREATE INDEX `maintenance_records_inventoryItemId_idx` ON `maintenance_records`(`inventoryItemId`);
CREATE INDEX `maintenance_records_maintenanceTemplateId_idx` ON `maintenance_records`(`maintenanceTemplateId`);

-- Add foreign key constraints
ALTER TABLE `inventory_items` ADD CONSTRAINT `inventory_items_maintenanceTemplateId_fkey` 
    FOREIGN KEY (`maintenanceTemplateId`) REFERENCES `maintenance_templates`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `maintenance_records` ADD CONSTRAINT `maintenance_records_inventoryItemId_fkey` 
    FOREIGN KEY (`inventoryItemId`) REFERENCES `inventory_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `maintenance_records` ADD CONSTRAINT `maintenance_records_maintenanceTemplateId_fkey` 
    FOREIGN KEY (`maintenanceTemplateId`) REFERENCES `maintenance_templates`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Note: companyId foreign key is optional (can be NULL for master templates)
-- We don't add a foreign key constraint for companyId since it can be NULL


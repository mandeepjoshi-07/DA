-- Add clientId field to projects table
-- This allows projects to reference clients while maintaining clientName for backward compatibility

ALTER TABLE `projects` ADD COLUMN `clientId` VARCHAR(191) NULL;

-- Add foreign key constraint
ALTER TABLE `projects` ADD CONSTRAINT `projects_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients` (`id`) ON DELETE SET NULL;

-- Add index for clientId lookups
ALTER TABLE `projects` ADD INDEX `projects_clientId_idx` (`clientId`);


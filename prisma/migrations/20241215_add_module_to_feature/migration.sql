-- AddModuleToFeature migration
-- This migration adds a module column to the features table

-- Add the module column to the features table
ALTER TABLE `features` ADD COLUMN `module` VARCHAR(191) NULL;

-- Update existing features to have empty string for module (since it's nullable)
-- This is optional - you can leave them as NULL if you prefer
UPDATE `features` SET `module` = '' WHERE `module` IS NULL;

-- Add discount fields to projects table
ALTER TABLE `projects` 
ADD COLUMN `discountType` VARCHAR(191) NULL,
ADD COLUMN `discountValue` DECIMAL(12, 2) NULL,
ADD COLUMN `subtotal` DECIMAL(12, 2) NULL,
ADD COLUMN `total` DECIMAL(12, 2) NULL;

-- Add discount fields to project_inventory_items table
ALTER TABLE `project_inventory_items`
ADD COLUMN `subtotal` FLOAT NULL,
ADD COLUMN `discountType` VARCHAR(191) NULL,
ADD COLUMN `discountValue` FLOAT NULL;


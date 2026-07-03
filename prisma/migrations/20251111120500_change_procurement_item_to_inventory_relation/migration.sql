-- Migration: Change ProcurementItem foreign key from InventoryItem to Inventory
-- Date: 2025-11-11
-- Description: Updates procurement_items table to reference inventory table instead of inventory_items table

-- Step 1: Drop the existing foreign key constraint from procurement_items to inventory_items
-- First, find and drop the foreign key constraint
SET @constraint_name = (
    SELECT CONSTRAINT_NAME 
    FROM information_schema.KEY_COLUMN_USAGE 
    WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'procurement_items' 
    AND COLUMN_NAME = 'inventoryId' 
    AND REFERENCED_TABLE_NAME = 'inventory_items'
    LIMIT 1
);

SET @sql = IF(@constraint_name IS NOT NULL, 
    CONCAT('ALTER TABLE `procurement_items` DROP FOREIGN KEY `', @constraint_name, '`'), 
    'SELECT "Foreign key constraint not found, skipping drop"'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 2: Add new foreign key constraint from procurement_items to inventory table
-- Note: This will only work if inventoryId values in procurement_items exist in inventory table
ALTER TABLE `procurement_items` 
ADD CONSTRAINT `procurement_items_inventoryId_fkey` 
FOREIGN KEY (`inventoryId`) REFERENCES `inventory`(`id`) 
ON DELETE SET NULL 
ON UPDATE CASCADE;

-- Note: If there are existing procurement_items with inventoryId values that don't exist in inventory table,
-- you may need to update or remove those records before running this migration.
-- You can check with: SELECT * FROM procurement_items WHERE inventoryId IS NOT NULL AND inventoryId NOT IN (SELECT id FROM inventory);


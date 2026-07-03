-- Migration: Remove inventoryId from procurement_items, keep only inventoryItemId
-- Date: 2025-11-19
-- Description: Removes inventoryId column and foreign key from procurement_items table, keeping only inventoryItemId relation

-- Step 0: Migrate existing inventoryId values to inventoryItemId
-- Update procurement_items to set inventoryItemId from inventory table where inventoryId exists
UPDATE `procurement_items` pi
INNER JOIN `inventory` inv ON pi.`inventoryId` = inv.`id`
SET pi.`inventoryItemId` = inv.`inventoryItemId`
WHERE pi.`inventoryId` IS NOT NULL 
  AND inv.`inventoryItemId` IS NOT NULL
  AND pi.`inventoryItemId` IS NULL;

-- Step 1: Drop the foreign key constraint from procurement_items to inventory
SET @constraint_name = (
    SELECT CONSTRAINT_NAME 
    FROM information_schema.KEY_COLUMN_USAGE 
    WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'procurement_items' 
    AND COLUMN_NAME = 'inventoryId' 
    AND REFERENCED_TABLE_NAME = 'inventory'
    LIMIT 1
);

SET @sql = IF(@constraint_name IS NOT NULL, 
    CONCAT('ALTER TABLE `procurement_items` DROP FOREIGN KEY `', @constraint_name, '`'), 
    'SELECT "Foreign key constraint not found, skipping drop"'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 2: Drop the index on inventoryId if it exists
SET @index_name = (
    SELECT INDEX_NAME 
    FROM information_schema.STATISTICS 
    WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'procurement_items' 
    AND COLUMN_NAME = 'inventoryId'
    LIMIT 1
);

SET @sql = IF(@index_name IS NOT NULL, 
    CONCAT('ALTER TABLE `procurement_items` DROP INDEX `', @index_name, '`'), 
    'SELECT "Index not found, skipping drop"'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 3: Drop the inventoryId column
SET @column_exists = (
    SELECT COUNT(*) 
    FROM information_schema.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'procurement_items' 
    AND COLUMN_NAME = 'inventoryId'
);

SET @sql = IF(@column_exists > 0, 
    'ALTER TABLE `procurement_items` DROP COLUMN `inventoryId`', 
    'SELECT "Column inventoryId does not exist, skipping drop"'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


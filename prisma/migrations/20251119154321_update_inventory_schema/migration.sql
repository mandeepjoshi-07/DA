-- Migration: Update Inventory table schema
-- Date: 2025-11-19
-- Description: 
-- 1. Remove unnecessary columns from inventory table
-- 2. Make inventoryItemId and supplierId nullable
-- 3. Add poId and serialNumber fields
-- 4. Add inventoryItemId to procurement_items table

-- Step 1: Remove unnecessary columns from inventory table
-- Note: MySQL doesn't support IF EXISTS for DROP COLUMN, so we'll use a stored procedure approach
-- or check if column exists before dropping. For safety, we'll drop them one by one with error handling.

SET @sql = '';
SELECT GROUP_CONCAT(
  CONCAT('ALTER TABLE `inventory` DROP COLUMN `', COLUMN_NAME, '`')
  SEPARATOR '; '
) INTO @sql
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'inventory'
  AND COLUMN_NAME IN ('name', 'description', 'category', 'sku', 'location', 'minStock', 'brand', 'model', 'specifications', 'status', 'unit', 'capacity');


  ALTER TABLE `inventory`
DROP COLUMN `name`,
DROP COLUMN `description`,
DROP COLUMN `category`,
DROP COLUMN `sku`,
DROP COLUMN `location`,
DROP COLUMN `minStock`,
DROP COLUMN `brand`,
DROP COLUMN `model`,
DROP COLUMN `specifications`,
DROP COLUMN `status`,
DROP COLUMN `unit`,
DROP COLUMN `capacity`;


SET @sql = IF(@sql IS NOT NULL AND @sql != '', @sql, 'SELECT "No columns to drop"');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 2: Make inventoryItemId and supplierId nullable
ALTER TABLE `inventory` 
  MODIFY COLUMN `inventoryItemId` VARCHAR(191) NULL,
  MODIFY COLUMN `supplierId` VARCHAR(191) NULL;

-- Step 3: Add poId field (nullable)
ALTER TABLE `inventory` 
  ADD COLUMN `poId` VARCHAR(191) NULL;

-- Step 4: Add serialNumber field (nullable)
ALTER TABLE `inventory` 
  ADD COLUMN `serialNumber` VARCHAR(191) NULL;

-- Step 5: Add foreign key for poId to purchase_orders
ALTER TABLE `inventory` 
  ADD CONSTRAINT `inventory_poId_fkey` 
  FOREIGN KEY (`poId`) REFERENCES `purchase_orders`(`id`) 
  ON DELETE SET NULL 
  ON UPDATE CASCADE;

-- Step 6: Add index for poId (check if it doesn't exist first)
SET @index_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.STATISTICS 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND INDEX_NAME = 'inventory_poId_idx'
);

SET @sql = IF(@index_exists = 0, 
  'CREATE INDEX `inventory_poId_idx` ON `inventory`(`poId`)', 
  'SELECT "Index already exists"');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 7: Add inventoryItemId to procurement_items table (nullable)
ALTER TABLE `procurement_items` 
  ADD COLUMN `inventoryItemId` VARCHAR(191) NULL;

-- Step 8: Add foreign key for inventoryItemId in procurement_items
ALTER TABLE `procurement_items` 
  ADD CONSTRAINT `procurement_items_inventoryItemId_fkey` 
  FOREIGN KEY (`inventoryItemId`) REFERENCES `inventory_items`(`id`) 
  ON DELETE SET NULL 
  ON UPDATE CASCADE;

-- Step 9: Add index for inventoryItemId in procurement_items (check if it doesn't exist first)
SET @index_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.STATISTICS 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'procurement_items' 
    AND INDEX_NAME = 'procurement_items_inventoryItemId_idx'
);

SET @sql = IF(@index_exists = 0, 
  'CREATE INDEX `procurement_items_inventoryItemId_idx` ON `procurement_items`(`inventoryItemId`)', 
  'SELECT "Index already exists"');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 10: Drop inventory_serial_numbers table
DROP TABLE IF EXISTS `inventory_serial_numbers`;

-- Step 11: Drop inventory_price_history table
DROP TABLE IF EXISTS `inventory_price_history`;

-- Step 12: Add isSoldOut flag to inventory table
ALTER TABLE `inventory` 
  ADD COLUMN `isSoldOut` BOOLEAN NOT NULL DEFAULT FALSE;

-- Step 13: Add index for isSoldOut for faster queries (MySQL doesn't support IF NOT EXISTS for CREATE INDEX)
SET @index_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.STATISTICS 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND INDEX_NAME = 'inventory_isSoldOut_idx'
);

SET @sql = IF(@index_exists = 0, 
  'CREATE INDEX `inventory_isSoldOut_idx` ON `inventory`(`isSoldOut`)',
  'SELECT ''Index already exists'' AS message'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


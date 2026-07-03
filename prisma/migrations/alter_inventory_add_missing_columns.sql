-- ALTER Migration: Add Missing Columns to Inventory Table
-- Date: 2025-01-XX
-- Description: Add missing columns (poId, serialNumber, blockQty, isSoldOut) and related indexes/foreign keys

-- Step 1: Add poId column (nullable)
ALTER TABLE `inventory` 
  ADD COLUMN `poId` VARCHAR(191) NULL;

-- Step 2: Add serialNumber column (nullable)
ALTER TABLE `inventory` 
  ADD COLUMN `serialNumber` VARCHAR(191) NULL;

-- Step 3: Add blockQty column (NOT NULL with default 0)
ALTER TABLE `inventory` 
  ADD COLUMN `blockQty` INTEGER NOT NULL DEFAULT 0;

-- Step 4: Add isSoldOut column (NOT NULL with default FALSE)
ALTER TABLE `inventory` 
  ADD COLUMN `isSoldOut` BOOLEAN NOT NULL DEFAULT FALSE;

-- Step 5: Add index for poId (if not exists)
SET @index_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.STATISTICS 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND INDEX_NAME = 'inventory_poId_idx'
);

SET @sql = IF(@index_exists = 0, 
  'CREATE INDEX `inventory_poId_idx` ON `inventory`(`poId`)', 
  'SELECT "Index already exists" AS message');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 6: Add composite index for companyId, supplierId, inventoryItemId (if not exists)
SET @index_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.STATISTICS 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND INDEX_NAME = 'inventory_companyId_supplierId_inventoryItemId_idx'
);

SET @sql = IF(@index_exists = 0, 
  'CREATE INDEX `inventory_companyId_supplierId_inventoryItemId_idx` ON `inventory`(`companyId`, `supplierId`, `inventoryItemId`)', 
  'SELECT "Index already exists" AS message');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 7: Add composite index for supplierId, inventoryItemId (if not exists)
SET @index_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.STATISTICS 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND INDEX_NAME = 'inventory_supplierId_inventoryItemId_idx'
);

SET @sql = IF(@index_exists = 0, 
  'CREATE INDEX `inventory_supplierId_inventoryItemId_idx` ON `inventory`(`supplierId`, `inventoryItemId`)', 
  'SELECT "Index already exists" AS message');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 8: Add index for companyId (if not exists)
SET @index_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.STATISTICS 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND INDEX_NAME = 'inventory_companyId_idx'
);

SET @sql = IF(@index_exists = 0, 
  'CREATE INDEX `inventory_companyId_idx` ON `inventory`(`companyId`)', 
  'SELECT "Index already exists" AS message');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 9: Add index for inventoryItemId (if not exists)
SET @index_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.STATISTICS 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND INDEX_NAME = 'inventory_inventoryItemId_idx'
);

SET @sql = IF(@index_exists = 0, 
  'CREATE INDEX `inventory_inventoryItemId_idx` ON `inventory`(`inventoryItemId`)', 
  'SELECT "Index already exists" AS message');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 10: Add foreign key for poId (if not exists)
SET @fk_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND CONSTRAINT_NAME = 'inventory_poId_fkey'
);

SET @sql = IF(@fk_exists = 0, 
  'ALTER TABLE `inventory` ADD CONSTRAINT `inventory_poId_fkey` FOREIGN KEY (`poId`) REFERENCES `purchase_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE', 
  'SELECT "Foreign key already exists" AS message');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 11: Add foreign key for companyId (if not exists)
SET @fk_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND CONSTRAINT_NAME = 'inventory_companyId_fkey'
);

SET @sql = IF(@fk_exists = 0, 
  'ALTER TABLE `inventory` ADD CONSTRAINT `inventory_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE', 
  'SELECT "Foreign key already exists" AS message');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 12: Add foreign key for supplierId (if not exists)
SET @fk_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND CONSTRAINT_NAME = 'inventory_supplierId_fkey'
);

SET @sql = IF(@fk_exists = 0, 
  'ALTER TABLE `inventory` ADD CONSTRAINT `inventory_supplierId_fkey` FOREIGN KEY (`supplierId`) REFERENCES `suppliers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE', 
  'SELECT "Foreign key already exists" AS message');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Step 13: Add foreign key for inventoryItemId (if not exists)
SET @fk_exists = (
  SELECT COUNT(*) 
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
  WHERE TABLE_SCHEMA = DATABASE() 
    AND TABLE_NAME = 'inventory' 
    AND CONSTRAINT_NAME = 'inventory_inventoryItemId_fkey'
);

SET @sql = IF(@fk_exists = 0, 
  'ALTER TABLE `inventory` ADD CONSTRAINT `inventory_inventoryItemId_fkey` FOREIGN KEY (`inventoryItemId`) REFERENCES `inventory_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE', 
  'SELECT "Foreign key already exists" AS message');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


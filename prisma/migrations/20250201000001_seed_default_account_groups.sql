-- Seed Script: Insert Default Account Groups
-- Date: 2025-02-01
-- Description: Insert default account groups structure for a specific company
-- Usage: Replace @company_id with your actual company ID before running

-- IMPORTANT: Replace 'YOUR_COMPANY_ID_HERE' with actual company ID
SET @company_id = 'YOUR_COMPANY_ID_HERE';

-- Check if company exists
SET @company_exists = (SELECT COUNT(*) FROM `companies` WHERE `id` = @company_id);

-- Only proceed if company exists
SET @sql = IF(@company_exists > 0, 
  'SELECT "Company found, proceeding with seed..." AS message',
  'SELECT "ERROR: Company not found! Please set correct company ID." AS message'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Check if account groups already exist for this company
SET @groups_exist = (SELECT COUNT(*) FROM `account_groups` WHERE `companyId` = @company_id AND `isSystem` = TRUE);

-- Only seed if groups don't exist
SET @should_seed = IF(@groups_exist = 0 AND @company_exists > 0, 1, 0);

-- Main Groups (Level 1)
SET @assets_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @liabilities_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @income_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @expenses_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @capital_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));

-- Insert Main Groups
INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @assets_id, 'Assets', 'ASS', 'assets', NULL, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @liabilities_id, 'Liabilities', 'LIAB', 'liabilities', NULL, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @income_id, 'Income', 'INC', 'income', NULL, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @expenses_id, 'Expenses', 'EXP', 'expenses', NULL, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @capital_id, 'Capital', 'CAP', 'capital', NULL, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Sub-Groups (Level 2) - Assets
SET @ca_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @fa_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @inv_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @laa_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @ca_id, 'Current Assets', 'CA', 'assets', @assets_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @fa_id, 'Fixed Assets', 'FA', 'assets', @assets_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @inv_id, 'Investments', 'INV', 'assets', @assets_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @laa_id, 'Loans and Advances (Assets)', 'LAA', 'assets', @assets_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Sub-Groups (Level 2) - Liabilities
SET @cl_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @ltl_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @cl_id, 'Current Liabilities', 'CL', 'liabilities', @liabilities_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @ltl_id, 'Long-term Liabilities', 'LTL', 'liabilities', @liabilities_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Sub-Groups (Level 2) - Income
SET @sales_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @oi_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @sales_id, 'Sales', 'SAL', 'income', @income_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @oi_id, 'Other Income', 'OI', 'income', @income_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Sub-Groups (Level 2) - Expenses
SET @de_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @ie_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @de_id, 'Direct Expenses', 'DE', 'expenses', @expenses_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @ie_id, 'Indirect Expenses', 'IE', 'expenses', @expenses_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Sub-Groups (Level 2) - Capital
SET @cap_acc_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));
SET @rs_id = CONCAT('ag_', REPLACE(UUID(), '-', ''));

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @cap_acc_id, 'Capital Account', 'CAP', 'capital', @capital_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  @rs_id, 'Reserves and Surplus', 'RS', 'capital', @capital_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Level 3 Groups - Current Assets
INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Cash and Bank', 'CB', 'assets', @ca_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Accounts Receivable', 'AR', 'assets', @ca_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Inventory', 'INV', 'assets', @ca_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Prepaid Expenses', 'PE', 'assets', @ca_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Level 3 Groups - Fixed Assets
INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Plant and Machinery', 'PM', 'assets', @fa_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Furniture and Fixtures', 'FF', 'assets', @fa_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Vehicles', 'VEH', 'assets', @fa_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Computer Equipment', 'CE', 'assets', @fa_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Level 3 Groups - Current Liabilities
INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Accounts Payable', 'AP', 'liabilities', @cl_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Short-term Loans', 'STL', 'liabilities', @cl_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Accrued Expenses', 'AE', 'liabilities', @cl_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Tax Payable', 'TP', 'liabilities', @cl_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Level 3 Groups - Long-term Liabilities
INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Long-term Loans', 'LTL', 'liabilities', @ltl_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Bonds Payable', 'BP', 'liabilities', @ltl_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Level 3 Groups - Sales
INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Product Sales', 'PS', 'income', @sales_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Service Revenue', 'SR', 'income', @sales_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Level 3 Groups - Other Income
INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Interest Income', 'II', 'income', @oi_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Discount Received', 'DR', 'income', @oi_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Miscellaneous Income', 'MI', 'income', @oi_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Level 3 Groups - Direct Expenses
INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Cost of Goods Sold', 'COGS', 'expenses', @de_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Purchase', 'PUR', 'expenses', @de_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Direct Labor', 'DL', 'expenses', @de_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Level 3 Groups - Indirect Expenses
INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Salaries and Wages', 'SW', 'expenses', @ie_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Rent', 'RENT', 'expenses', @ie_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Utilities', 'UTIL', 'expenses', @ie_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Office Supplies', 'OS', 'expenses', @ie_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Travel Expenses', 'TE', 'expenses', @ie_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Marketing Expenses', 'ME', 'expenses', @ie_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Depreciation', 'DEP', 'expenses', @ie_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

INSERT INTO `account_groups` (`id`, `name`, `code`, `type`, `parentId`, `companyId`, `isSystem`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ag_', REPLACE(UUID(), '-', '')), 'Interest Expense', 'IE', 'expenses', @ie_id, @company_id, TRUE, NOW(), NOW()
WHERE @should_seed = 1
ON DUPLICATE KEY UPDATE `updatedAt` = NOW();

-- Final verification
SELECT 
  CASE 
    WHEN @should_seed = 1 THEN CONCAT('Successfully seeded account groups for company: ', @company_id)
    WHEN @groups_exist > 0 THEN 'Account groups already exist for this company. Skipping seed.'
    WHEN @company_exists = 0 THEN 'ERROR: Company not found! Please set correct company ID.'
    ELSE 'Unknown error occurred.'
  END AS result;

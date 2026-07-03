-- Drop Script: Remove All Accounting Tables
-- Date: 2025-02-01
-- Description: Drop all accounting tables if rollback is needed
-- WARNING: This will delete all accounting data! Use with caution.

-- Disable foreign key checks temporarily
SET FOREIGN_KEY_CHECKS = 0;

-- Drop tables in reverse order of dependencies

-- Phase 2 Tables
DROP TABLE IF EXISTS `financial_years`;

-- Phase 1 Tables
DROP TABLE IF EXISTS `voucher_attachments`;
DROP TABLE IF EXISTS `voucher_entries`;
DROP TABLE IF EXISTS `vouchers`;
DROP TABLE IF EXISTS `ledgers`;
DROP TABLE IF EXISTS `account_heads`;
DROP TABLE IF EXISTS `account_groups`;

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = 1;

-- Verification: Check if tables are dropped
SELECT 
  TABLE_NAME,
  CASE 
    WHEN TABLE_NAME IN ('account_groups', 'account_heads', 'ledgers', 'vouchers', 'voucher_entries', 'voucher_attachments', 'financial_years')
    THEN 'STILL EXISTS - DROP FAILED'
    ELSE 'DROPPED SUCCESSFULLY'
  END AS status
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('account_groups', 'account_heads', 'ledgers', 'vouchers', 'voucher_entries', 'voucher_attachments', 'financial_years');


-- Drop Script: Remove Tally Integration Tables
-- Date: 2025-02-01
-- Description: Drop Tally integration tables if rollback is needed
-- WARNING: This will delete all Tally integration data! Use with caution.

-- Disable foreign key checks temporarily
SET FOREIGN_KEY_CHECKS = 0;

-- Drop tables in reverse order of dependencies
DROP TABLE IF EXISTS `tally_mappings`;
DROP TABLE IF EXISTS `tally_syncs`;
DROP TABLE IF EXISTS `tally_connections`;

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = 1;

-- Verification: Check if tables are dropped
SELECT 
  TABLE_NAME,
  CASE 
    WHEN TABLE_NAME IN ('tally_connections', 'tally_syncs', 'tally_mappings')
    THEN 'STILL EXISTS - DROP FAILED'
    ELSE 'DROPPED SUCCESSFULLY'
  END AS status
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('tally_connections', 'tally_syncs', 'tally_mappings');


-- ============================================================================
-- Migration: 2026-04-10
-- Features:
--   1. Work Stages Permission (companies table)
--   2. HRMS Role Default Permissions (hrms_roles table)
-- Database: MySQL
-- Run these queries manually on the production/staging DB.
-- ============================================================================


-- ============================================================================
-- 1. COMPANIES TABLE — Work Stages Permission columns
-- ============================================================================

-- Enable/disable work stages feature entirely for the company (default ON)
ALTER TABLE `companies`
  ADD COLUMN `workStagesEnabled` TINYINT(1) NOT NULL DEFAULT 1
    COMMENT 'If 0, no workflow stages are created when a project is created',

  ADD COLUMN `workStagePermissionEnabled` TINYINT(1) NOT NULL DEFAULT 0
    COMMENT 'If 1, only stages listed in allowedWorkStages are created',

  ADD COLUMN `allowedWorkStages` JSON NULL
    COMMENT 'JSON array of allowed stage names, e.g. ["Design","Survey"]. NULL = all stages allowed';

-- Verify
-- SELECT workStagesEnabled, workStagePermissionEnabled, allowedWorkStages FROM companies LIMIT 3;


-- ============================================================================
-- 2. HRMS_ROLES TABLE — defaultPermissions column
-- ============================================================================

-- Stores default FeatureModule permission keys for this role.
-- e.g. ["DASHBOARD","PROJECTS","INVENTORY"]
-- Auto-filled when an admin creates a user with this role.
ALTER TABLE `hrms_roles`
  ADD COLUMN `defaultPermissions` JSON NULL
    COMMENT 'Array of FeatureModule keys auto-filled on user creation';

-- Optional: seed sensible defaults for existing system roles
-- (only updates rows where defaultPermissions is still NULL)

UPDATE `hrms_roles` SET `defaultPermissions` = '["DASHBOARD","PROJECTS","ENQUIRIES","FINANCIAL","OPERATIONS","MANAGEMENT","MOBILE_APP","WORKER_TRACKING","SUPPLIERS","PURCHASE_ORDERS","RECEIVING","INVENTORY","MAINTENANCE","ACCOUNTS","AI_ASSISTANT","HRMS"]'
  WHERE `slug` IN ('admin', 'owner') AND `defaultPermissions` IS NULL;

UPDATE `hrms_roles` SET `defaultPermissions` = '["DASHBOARD","PROJECTS","ENQUIRIES","OPERATIONS","WORKER_TRACKING","INVENTORY"]'
  WHERE `slug` = 'manager' AND `defaultPermissions` IS NULL;

UPDATE `hrms_roles` SET `defaultPermissions` = '["DASHBOARD","HRMS","MANAGEMENT"]'
  WHERE `slug` = 'hr_admin' AND `defaultPermissions` IS NULL;

UPDATE `hrms_roles` SET `defaultPermissions` = '["DASHBOARD","PROJECTS","MOBILE_APP"]'
  WHERE `slug` = 'technician' AND `defaultPermissions` IS NULL;

UPDATE `hrms_roles` SET `defaultPermissions` = '["DASHBOARD","PROJECTS"]'
  WHERE `slug` = 'user' AND `defaultPermissions` IS NULL;

UPDATE `hrms_roles` SET `defaultPermissions` = '[]'
  WHERE `slug` = 'worker' AND `defaultPermissions` IS NULL;

-- Verify
-- SELECT slug, defaultPermissions FROM hrms_roles;

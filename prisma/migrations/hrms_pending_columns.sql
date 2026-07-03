-- ============================================================
-- HRMS Pending Columns Migration
-- Run this in MySQL Workbench
-- Safe to run multiple times (uses IF NOT EXISTS)
-- ============================================================

-- ============================================================
-- 1. users table — Add HRMS fields
-- ============================================================
ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `employeeId`       VARCHAR(191)   NULL,
  ADD COLUMN IF NOT EXISTS `designation`      VARCHAR(191)   NULL,
  ADD COLUMN IF NOT EXISTS `dateOfJoining`    DATETIME(3)    NULL,
  ADD COLUMN IF NOT EXISTS `dateOfBirth`      DATETIME(3)    NULL,
  ADD COLUMN IF NOT EXISTS `gender`           VARCHAR(191)   NULL,
  ADD COLUMN IF NOT EXISTS `employeeAddress`  TEXT           NULL,
  ADD COLUMN IF NOT EXISTS `emergencyContact` JSON           NULL,
  ADD COLUMN IF NOT EXISTS `employeeStatus`   VARCHAR(191)   NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS `bankDetails`      JSON           NULL,
  ADD COLUMN IF NOT EXISTS `documents`        JSON           NULL,
  ADD COLUMN IF NOT EXISTS `roles`            JSON           NULL,
  ADD COLUMN IF NOT EXISTS `shiftStart`       VARCHAR(10)    NULL,
  ADD COLUMN IF NOT EXISTS `shiftEnd`         VARCHAR(10)    NULL,
  ADD COLUMN IF NOT EXISTS `managerId`        VARCHAR(191)   NULL,
  ADD COLUMN IF NOT EXISTS `officeLatitude`   DECIMAL(10,8)  NULL,
  ADD COLUMN IF NOT EXISTS `officeLongitude`  DECIMAL(11,8)  NULL,
  ADD COLUMN IF NOT EXISTS `officeRadius`     INT            NULL DEFAULT 100;

-- ============================================================
-- 2. attendance table — This is the REAL attendance table in DB
--    (not hrms_attendance — that table does NOT exist)
--    Add missing columns if not present
-- ============================================================
ALTER TABLE `attendance`
  ADD COLUMN IF NOT EXISTS `workHours`          DECIMAL(5,2)   NULL,
  ADD COLUMN IF NOT EXISTS `totalMinutes`       INT            NULL,
  ADD COLUMN IF NOT EXISTS `totalBreakMinutes`  INT            NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `breakStart`         DATETIME(3)    NULL,
  ADD COLUMN IF NOT EXISTS `breakEnd`           DATETIME(3)    NULL,
  ADD COLUMN IF NOT EXISTS `deviceInfo`         VARCHAR(500)   NULL,
  ADD COLUMN IF NOT EXISTS `isOutsideOffice`    TINYINT(1)     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `approvalStatus`     VARCHAR(50)    NULL,
  ADD COLUMN IF NOT EXISTS `approvedBy`         VARCHAR(191)   NULL,
  ADD COLUMN IF NOT EXISTS `approvedAt`         DATETIME(3)    NULL,
  ADD COLUMN IF NOT EXISTS `notes`              TEXT           NULL;

-- Add indexes on attendance
ALTER TABLE `attendance`
  ADD INDEX IF NOT EXISTS `attendance_status`          (`status`),
  ADD INDEX IF NOT EXISTS `attendance_isOutsideOffice` (`isOutsideOffice`),
  ADD INDEX IF NOT EXISTS `attendance_approvalStatus`  (`approvalStatus`);

-- ============================================================
-- 3. leave_applications table — Add missing columns
-- ============================================================
ALTER TABLE `leave_applications`
  ADD COLUMN IF NOT EXISTS `totalDays`             FLOAT          NULL,
  ADD COLUMN IF NOT EXISTS `halfDay`               TINYINT(1)     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `attachment`            VARCHAR(500)   NULL,
  ADD COLUMN IF NOT EXISTS `clarificationRequest`  TEXT           NULL,
  ADD COLUMN IF NOT EXISTS `approverId`            VARCHAR(191)   NULL,
  ADD COLUMN IF NOT EXISTS `remarks`               TEXT           NULL;

-- ============================================================
-- 4. salary_structures table — Create if not exists
-- ============================================================
CREATE TABLE IF NOT EXISTS `salary_structures` (
  `id`            VARCHAR(191)   NOT NULL,
  `userId`        VARCHAR(191)   NOT NULL,
  `companyId`     VARCHAR(191)   NOT NULL,
  `basic`         DOUBLE         NOT NULL DEFAULT 0,
  `hra`           DOUBLE         NOT NULL DEFAULT 0,
  `conveyance`    DOUBLE         NOT NULL DEFAULT 0,
  `medical`       DOUBLE         NOT NULL DEFAULT 0,
  `bonus`         DOUBLE         NOT NULL DEFAULT 0,
  `pfDeduction`   DOUBLE         NOT NULL DEFAULT 0,
  `esiDeduction`  DOUBLE         NOT NULL DEFAULT 0,
  `tdsDeduction`  DOUBLE         NOT NULL DEFAULT 0,
  `effectiveFrom` DATETIME(3)    NOT NULL,
  `isActive`      TINYINT(1)     NOT NULL DEFAULT 1,
  `createdAt`     DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`     DATETIME(3)    NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `salary_structures_userId` (`userId`),
  INDEX `salary_structures_companyId` (`companyId`),
  CONSTRAINT `salary_structures_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 5. leave_types table — Create if not exists
-- ============================================================
CREATE TABLE IF NOT EXISTS `leave_types` (
  `id`           VARCHAR(191)   NOT NULL,
  `name`         VARCHAR(191)   NOT NULL,
  `code`         VARCHAR(191)   NOT NULL DEFAULT '',
  `description`  TEXT           NULL,
  `maxDays`      INT            NULL,
  `carryForward` TINYINT(1)     NOT NULL DEFAULT 0,
  `companyId`    VARCHAR(191)   NOT NULL,
  `isActive`     TINYINT(1)     NOT NULL DEFAULT 1,
  `createdAt`    DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`    DATETIME(3)    NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `leave_types_companyId` (`companyId`),
  CONSTRAINT `leave_types_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 6. leave_balances table — Create if not exists
-- ============================================================
CREATE TABLE IF NOT EXISTS `leave_balances` (
  `id`            VARCHAR(191)   NOT NULL,
  `userId`        VARCHAR(191)   NOT NULL,
  `leaveTypeId`   VARCHAR(191)   NOT NULL,
  `year`          INT            NOT NULL,
  `totalDays`     DOUBLE         NOT NULL,
  `usedDays`      DOUBLE         NOT NULL DEFAULT 0,
  `remainingDays` DOUBLE         NOT NULL,
  `companyId`     VARCHAR(191)   NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `leave_balances_userId_leaveTypeId_year` (`userId`, `leaveTypeId`, `year`),
  INDEX `leave_balances_companyId` (`companyId`),
  INDEX `leave_balances_userId` (`userId`),
  CONSTRAINT `leave_balances_userId_fkey`      FOREIGN KEY (`userId`)      REFERENCES `users`       (`id`) ON DELETE CASCADE,
  CONSTRAINT `leave_balances_leaveTypeId_fkey` FOREIGN KEY (`leaveTypeId`) REFERENCES `leave_types` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 7. hrms_roles table — Create if not exists
-- ============================================================
CREATE TABLE IF NOT EXISTS `hrms_roles` (
  `id`        VARCHAR(191)   NOT NULL,
  `name`      VARCHAR(191)   NOT NULL,
  `slug`      VARCHAR(191)   NOT NULL,
  `color`     VARCHAR(191)   NOT NULL DEFAULT 'gray',
  `companyId` VARCHAR(191)   NOT NULL,
  `isActive`  TINYINT(1)     NOT NULL DEFAULT 1,
  `createdAt` DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3)    NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `hrms_roles_slug_companyId` (`slug`, `companyId`),
  INDEX `hrms_roles_companyId` (`companyId`),
  CONSTRAINT `hrms_roles_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 8. payslips table — Add missing FK if needed
-- ============================================================
ALTER TABLE `payslips`
  DROP FOREIGN KEY IF EXISTS `payslips_employeeId_fkey`;

ALTER TABLE `payslips`
  ADD CONSTRAINT `payslips_employeeId_fkey`
  FOREIGN KEY IF NOT EXISTS (`employeeId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;




-- -- First drop FK if exists (ignore error if not exists)
-- ALTER TABLE `payslips` DROP FOREIGN KEY IF EXISTS `payslips_employeeId_fkey`;

-- -- Delete orphan payslips where employeeId doesn't match any user
-- DELETE FROM `payslips` WHERE `employeeId` NOT IN (SELECT `id` FROM `users`);

-- -- Now safely add the FK
-- ALTER TABLE `payslips`
--   ADD CONSTRAINT `payslips_employeeId_fkey`
--   FOREIGN KEY (`employeeId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================
-- Done
-- ============================================================
SELECT 'Migration completed successfully' AS status;

-- ============================================================
-- HRMS MODULE - MySQL Queries
-- Run these in your MySQL client / phpMyAdmin / TablePlus
-- ============================================================
 
-- 1. Add HRMS fields to existing users table (all NULL - backward compatible)
ALTER TABLE users
  ADD COLUMN employeeId       VARCHAR(50)   NULL AFTER emailVerifiedAt,
  ADD COLUMN designation      VARCHAR(100)  NULL AFTER employeeId,
  ADD COLUMN dateOfJoining    DATETIME      NULL AFTER designation,
  ADD COLUMN dateOfBirth      DATETIME      NULL AFTER dateOfJoining,
  ADD COLUMN gender           VARCHAR(20)   NULL AFTER dateOfBirth,
  ADD COLUMN employeeAddress  TEXT          NULL AFTER gender,
  ADD COLUMN emergencyContact JSON          NULL AFTER employeeAddress,
  ADD COLUMN employeeStatus   VARCHAR(30)   NULL DEFAULT 'active' AFTER emergencyContact,
  ADD COLUMN hrDepartmentId   VARCHAR(191)  NULL AFTER employeeStatus,
  ADD COLUMN bankDetails      JSON          NULL AFTER hrDepartmentId,
  ADD COLUMN documents        JSON          NULL AFTER bankDetails,
  ADD COLUMN roles            JSON          NULL AFTER documents;
 
-- 2. Add index on hrDepartmentId
ALTER TABLE users
  ADD INDEX users_hrDepartmentId_fkey (hrDepartmentId);
 
-- ============================================================
-- 3. Create departments table
-- ============================================================
CREATE TABLE departments (
  id          VARCHAR(191)  NOT NULL,
  name        VARCHAR(191)  NOT NULL,
  code        VARCHAR(191)  NOT NULL,
  headUserId  VARCHAR(191)  NULL,
  companyId   VARCHAR(191)  NOT NULL,
  costCenter  VARCHAR(191)  NULL,
  description TEXT          NULL,
  isActive    TINYINT(1)    NOT NULL DEFAULT 1,
  createdAt   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt   DATETIME(3)   NOT NULL,
 
  PRIMARY KEY (id),
  INDEX departments_companyId_idx (companyId),
  INDEX departments_headUserId_idx (headUserId),
 
  CONSTRAINT departments_companyId_fkey
    FOREIGN KEY (companyId) REFERENCES companies(id) ON DELETE CASCADE,
 
  CONSTRAINT departments_headUserId_fkey
    FOREIGN KEY (headUserId) REFERENCES users(id) ON DELETE SET NULL
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 
-- ============================================================
-- 4. Add FK from users.hrDepartmentId -> departments.id
-- ============================================================
ALTER TABLE users
  ADD CONSTRAINT users_hrDepartmentId_fkey
    FOREIGN KEY (hrDepartmentId) REFERENCES departments(id) ON DELETE SET NULL;
 
-- ============================================================
-- 5. Create leave_types table
-- ============================================================
CREATE TABLE leave_types (
  id           VARCHAR(191)  NOT NULL,
  name         VARCHAR(191)  NOT NULL,
  code         VARCHAR(191)  NOT NULL,
  maxDays      INT           NOT NULL,
  carryForward TINYINT(1)    NOT NULL DEFAULT 0,
  companyId    VARCHAR(191)  NOT NULL,
  isActive     TINYINT(1)    NOT NULL DEFAULT 1,
  createdAt    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt    DATETIME(3)   NOT NULL,
 
  PRIMARY KEY (id),
  INDEX leave_types_companyId_idx (companyId),
 
  CONSTRAINT leave_types_companyId_fkey
    FOREIGN KEY (companyId) REFERENCES companies(id) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 
-- ============================================================
-- 6. Create leave_balances table
-- ============================================================
CREATE TABLE leave_balances (
  id            VARCHAR(191)  NOT NULL,
  userId        VARCHAR(191)  NOT NULL,
  leaveTypeId   VARCHAR(191)  NOT NULL,
  year          INT           NOT NULL,
  totalDays     DOUBLE        NOT NULL,
  usedDays      DOUBLE        NOT NULL DEFAULT 0,
  remainingDays DOUBLE        NOT NULL,
  companyId     VARCHAR(191)  NOT NULL,
 
  PRIMARY KEY (id),
  UNIQUE KEY leave_balances_userId_leaveTypeId_year_key (userId, leaveTypeId, year),
  INDEX leave_balances_companyId_idx (companyId),
  INDEX leave_balances_userId_idx (userId),
 
  CONSTRAINT leave_balances_userId_fkey
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
 
  CONSTRAINT leave_balances_leaveTypeId_fkey
    FOREIGN KEY (leaveTypeId) REFERENCES leave_types(id) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 
-- ============================================================
-- 7. Create leave_applications table
-- ============================================================
CREATE TABLE leave_applications (
  id          VARCHAR(191)  NOT NULL,
  userId      VARCHAR(191)  NOT NULL,
  leaveTypeId VARCHAR(191)  NOT NULL,
  startDate   DATETIME(3)   NOT NULL,
  endDate     DATETIME(3)   NOT NULL,
  totalDays   DOUBLE        NOT NULL,
  reason      TEXT          NULL,
  status      VARCHAR(191)  NOT NULL DEFAULT 'pending',
  approverId  VARCHAR(191)  NULL,
  approvedAt  DATETIME(3)   NULL,
  remarks     TEXT          NULL,
  companyId   VARCHAR(191)  NOT NULL,
  createdAt   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt   DATETIME(3)   NOT NULL,
 
  PRIMARY KEY (id),
  INDEX leave_applications_companyId_idx (companyId),
  INDEX leave_applications_userId_idx (userId),
  INDEX leave_applications_status_idx (status),
 
  CONSTRAINT leave_applications_userId_fkey
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
 
  CONSTRAINT leave_applications_approverId_fkey
    FOREIGN KEY (approverId) REFERENCES users(id) ON DELETE SET NULL,
 
  CONSTRAINT leave_applications_leaveTypeId_fkey
    FOREIGN KEY (leaveTypeId) REFERENCES leave_types(id)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 
-- ============================================================
-- 8. Create salary_structures table
-- ============================================================
CREATE TABLE salary_structures (
  id            VARCHAR(191)  NOT NULL,
  userId        VARCHAR(191)  NOT NULL,
  companyId     VARCHAR(191)  NOT NULL,
  basic         DOUBLE        NOT NULL DEFAULT 0,
  hra           DOUBLE        NOT NULL DEFAULT 0,
  conveyance    DOUBLE        NOT NULL DEFAULT 0,
  medical       DOUBLE        NOT NULL DEFAULT 0,
  bonus         DOUBLE        NOT NULL DEFAULT 0,
  pfDeduction   DOUBLE        NOT NULL DEFAULT 0,
  esiDeduction  DOUBLE        NOT NULL DEFAULT 0,
  tdsDeduction  DOUBLE        NOT NULL DEFAULT 0,
  effectiveFrom DATETIME(3)   NOT NULL,
  isActive      TINYINT(1)    NOT NULL DEFAULT 1,
  createdAt     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt     DATETIME(3)   NOT NULL,
 
  PRIMARY KEY (id),
  INDEX salary_structures_userId_idx (userId),
  INDEX salary_structures_companyId_idx (companyId),
 
  CONSTRAINT salary_structures_userId_fkey
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 
-- ============================================================
-- 9. Create payslips table
-- ============================================================
CREATE TABLE payslips (
  id              VARCHAR(191)  NOT NULL,
  userId          VARCHAR(191)  NOT NULL,
  companyId       VARCHAR(191)  NOT NULL,
  month           INT           NOT NULL,
  year            INT           NOT NULL,
  grossSalary     DOUBLE        NOT NULL,
  totalDeductions DOUBLE        NOT NULL,
  netSalary       DOUBLE        NOT NULL,
  components      JSON          NULL,
  status          VARCHAR(191)  NOT NULL DEFAULT 'draft',
  generatedAt     DATETIME(3)   NULL,
  paidAt          DATETIME(3)   NULL,
  createdAt       DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt       DATETIME(3)   NOT NULL,
 
  PRIMARY KEY (id),
  UNIQUE KEY payslips_userId_month_year_key (userId, month, year),
  INDEX payslips_companyId_idx (companyId),
  INDEX payslips_userId_idx (userId),
 
  CONSTRAINT payslips_userId_fkey
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 

 CREATE TABLE IF NOT EXISTS hrms_roles (
  id          VARCHAR(191) NOT NULL,
  name        VARCHAR(100) NOT NULL,
  slug        VARCHAR(100) NOT NULL,
  color       VARCHAR(30)  NOT NULL DEFAULT 'gray',
  companyId   VARCHAR(191) NOT NULL,
  isActive    TINYINT(1)   NOT NULL DEFAULT 1,
  createdAt   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (id),
  UNIQUE KEY hrms_roles_slug_companyId (slug, companyId),
  INDEX hrms_roles_companyId_idx (companyId),

  CONSTRAINT hrms_roles_companyId_fkey
    FOREIGN KEY (companyId) REFERENCES companies(id) ON DELETE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- ============================================================
-- DONE. Verify with:
-- SHOW TABLES LIKE '%department%';
-- SHOW TABLES LIKE '%leave%';
-- SHOW TABLES LIKE '%salary%';
-- SHOW TABLES LIKE '%payslip%';
-- SHOW COLUMNS FROM users LIKE 'employee%';
-- ============================================================
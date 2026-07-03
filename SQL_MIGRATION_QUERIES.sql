-- ============================================================================
-- SQL Migration Queries for Reminder Email System
-- Database: MySQL
-- ============================================================================

-- ============================================================================
-- ADD COLUMNS TO USERS TABLE
-- ============================================================================

-- Add email verification reminder fields to users table
ALTER TABLE users ADD COLUMN emailVerificationRemindersSent INT DEFAULT 0 AFTER emailVerifiedAt;
ALTER TABLE users ADD COLUMN lastEmailVerificationReminderSentAt DATETIME NULL AFTER emailVerificationRemindersSent;

-- ============================================================================
-- ADD COLUMNS TO COMPANIES TABLE
-- ============================================================================

-- Add onboarding reminder fields to companies table
ALTER TABLE companies ADD COLUMN onboardingRemindersSent INT DEFAULT 0 AFTER isFreeTrial;
ALTER TABLE companies ADD COLUMN lastOnboardingReminderSentAt DATETIME NULL AFTER onboardingRemindersSent;

-- ============================================================================
-- CREATE INDEXES FOR PERFORMANCE
-- ============================================================================

-- Index for email verification reminders query
CREATE INDEX idx_users_emailVerified_emailVerificationRemindersSent 
ON users(emailVerified, emailVerificationRemindersSent);

-- Index for onboarding reminders query
CREATE INDEX idx_companies_onboardingCompleted_onboardingRemindersSent 
ON companies(onboardingCompleted, onboardingRemindersSent);

-- Index for timestamp-based queries
CREATE INDEX idx_users_lastEmailVerificationReminderSentAt 
ON users(lastEmailVerificationReminderSentAt);

CREATE INDEX idx_companies_lastOnboardingReminderSentAt 
ON companies(lastOnboardingReminderSentAt);

-- ============================================================================
-- VERIFY COLUMNS WERE ADDED
-- ============================================================================

-- Check users table structure
-- DESCRIBE users;

-- Check companies table structure
-- DESCRIBE companies;

-- ============================================================================
-- SAMPLE QUERIES FOR TESTING
-- ============================================================================

-- Get users needing email verification reminders
SELECT 
  id,
  email,
  firstName,
  createdAt,
  emailVerified,
  emailVerificationRemindersSent,
  lastEmailVerificationReminderSentAt
FROM users
WHERE emailVerified = false
ORDER BY createdAt DESC;

-- Get companies needing onboarding reminders
SELECT 
  id,
  name,
  email,
  onboardingCompleted,
  onboardingRemindersSent,
  lastOnboardingReminderSentAt
FROM companies
WHERE onboardingCompleted = false
ORDER BY createdAt DESC;

-- Get users with reminder history
SELECT 
  id,
  email,
  firstName,
  emailVerificationRemindersSent,
  lastEmailVerificationReminderSentAt
FROM users
WHERE emailVerificationRemindersSent > 0
ORDER BY lastEmailVerificationReminderSentAt DESC;

-- Get companies with reminder history
SELECT 
  id,
  name,
  email,
  onboardingRemindersSent,
  lastOnboardingReminderSentAt
FROM companies
WHERE onboardingRemindersSent > 0
ORDER BY lastOnboardingReminderSentAt DESC;

-- ============================================================================
-- UPDATE QUERIES (FOR TESTING/MANUAL OPERATIONS)
-- ============================================================================

-- Update user email verification reminder count
-- UPDATE users 
-- SET emailVerificationRemindersSent = emailVerificationRemindersSent + 1,
--     lastEmailVerificationReminderSentAt = NOW()
-- WHERE id = 'user_id_here' AND emailVerified = false;

-- Stop email verification reminders for a user
-- UPDATE users 
-- SET emailVerificationRemindersSent = 0,
--     lastEmailVerificationReminderSentAt = NULL
-- WHERE id = 'user_id_here';

-- Update company onboarding reminder count
-- UPDATE companies 
-- SET onboardingRemindersSent = onboardingRemindersSent + 1,
--     lastOnboardingReminderSentAt = NOW()
-- WHERE id = 'company_id_here' AND onboardingCompleted = false;

-- Stop onboarding reminders for a company
-- UPDATE companies 
-- SET onboardingRemindersSent = 0,
--     lastOnboardingReminderSentAt = NULL,
--     onboardingCompleted = true
-- WHERE id = 'company_id_here';

-- ============================================================================
-- ROLLBACK QUERIES (IF NEEDED)
-- ============================================================================

-- Drop indexes
-- DROP INDEX idx_users_emailVerified_emailVerificationRemindersSent ON users;
-- DROP INDEX idx_companies_onboardingCompleted_onboardingRemindersSent ON companies;
-- DROP INDEX idx_users_lastEmailVerificationReminderSentAt ON users;
-- DROP INDEX idx_companies_lastOnboardingReminderSentAt ON companies;

-- Remove columns from users table
-- ALTER TABLE users DROP COLUMN emailVerificationRemindersSent;
-- ALTER TABLE users DROP COLUMN lastEmailVerificationReminderSentAt;

-- Remove columns from companies table
-- ALTER TABLE companies DROP COLUMN onboardingRemindersSent;
-- ALTER TABLE companies DROP COLUMN lastOnboardingReminderSentAt;

-- ============================================================================
-- COLUMN SPECIFICATIONS
-- ============================================================================

-- Users Table New Columns:
-- 1. emailVerificationRemindersSent
--    Type: INT
--    Default: 0
--    Nullable: No
--    Purpose: Counter for how many verification reminders have been sent
--    Values: 0 (no reminders), 1 (first), 2 (second), 3+ (third and weekly)

-- 2. lastEmailVerificationReminderSentAt
--    Type: DATETIME
--    Default: NULL
--    Nullable: Yes
--    Purpose: Timestamp of the last verification reminder sent
--    Usage: Calculate when next weekly reminder should be sent

-- Companies Table New Columns:
-- 1. onboardingRemindersSent
--    Type: INT
--    Default: 0
--    Nullable: No
--    Purpose: Counter for how many onboarding reminders have been sent
--    Values: 0 (no reminders), 1 (first), 2 (second), 3+ (third and weekly)

-- 2. lastOnboardingReminderSentAt
--    Type: DATETIME
--    Default: NULL
--    Nullable: Yes
--    Purpose: Timestamp of the last onboarding reminder sent
--    Usage: Calculate when next weekly reminder should be sent

-- ============================================================================
-- ADVANCED QUERIES
-- ============================================================================

-- Get users who need first email verification reminder (15 minutes after signup)
SELECT 
  u.id,
  u.email,
  u.firstName,
  u.createdAt,
  TIMESTAMPDIFF(MINUTE, u.createdAt, NOW()) as minutes_since_signup
FROM users u
WHERE u.emailVerified = false
  AND u.emailVerificationRemindersSent = 0
  AND TIMESTAMPDIFF(MINUTE, u.createdAt, NOW()) >= 15
  AND TIMESTAMPDIFF(MINUTE, u.createdAt, NOW()) < 16
ORDER BY u.createdAt DESC;

-- Get users who need second email verification reminder (1 day after signup)
SELECT 
  u.id,
  u.email,
  u.firstName,
  u.createdAt,
  TIMESTAMPDIFF(DAY, u.createdAt, NOW()) as days_since_signup
FROM users u
WHERE u.emailVerified = false
  AND u.emailVerificationRemindersSent = 1
  AND TIMESTAMPDIFF(DAY, u.createdAt, NOW()) >= 1
  AND TIMESTAMPDIFF(DAY, u.createdAt, NOW()) < 2
ORDER BY u.createdAt DESC;

-- Get users who need third email verification reminder (7 days after signup)
SELECT 
  u.id,
  u.email,
  u.firstName,
  u.createdAt,
  TIMESTAMPDIFF(DAY, u.createdAt, NOW()) as days_since_signup
FROM users u
WHERE u.emailVerified = false
  AND u.emailVerificationRemindersSent = 2
  AND TIMESTAMPDIFF(DAY, u.createdAt, NOW()) >= 7
  AND TIMESTAMPDIFF(DAY, u.createdAt, NOW()) < 8
ORDER BY u.createdAt DESC;

-- Get users who need weekly email verification reminders (7+ days after signup)
SELECT 
  u.id,
  u.email,
  u.firstName,
  u.createdAt,
  u.emailVerificationRemindersSent,
  u.lastEmailVerificationReminderSentAt,
  TIMESTAMPDIFF(DAY, u.lastEmailVerificationReminderSentAt, NOW()) as days_since_last_reminder
FROM users u
WHERE u.emailVerified = false
  AND u.emailVerificationRemindersSent >= 3
  AND TIMESTAMPDIFF(DAY, u.lastEmailVerificationReminderSentAt, NOW()) >= 7
ORDER BY u.lastEmailVerificationReminderSentAt ASC;

-- Get companies that need first onboarding reminder (1 day after first user verifies email)
SELECT 
  c.id,
  c.name,
  c.email,
  c.onboardingCompleted,
  c.onboardingRemindersSent,
  MIN(u.emailVerifiedAt) as first_user_verified_at,
  TIMESTAMPDIFF(DAY, MIN(u.emailVerifiedAt), NOW()) as days_since_first_verification
FROM companies c
INNER JOIN users u ON c.id = u.companyId
WHERE c.onboardingCompleted = false
  AND u.emailVerified = true
  AND u.emailVerifiedAt IS NOT NULL
  AND c.onboardingRemindersSent = 0
GROUP BY c.id
HAVING TIMESTAMPDIFF(DAY, MIN(u.emailVerifiedAt), NOW()) >= 1
  AND TIMESTAMPDIFF(DAY, MIN(u.emailVerifiedAt), NOW()) < 2
ORDER BY c.createdAt DESC;

-- Get companies that need weekly onboarding reminders
SELECT 
  c.id,
  c.name,
  c.email,
  c.onboardingCompleted,
  c.onboardingRemindersSent,
  c.lastOnboardingReminderSentAt,
  TIMESTAMPDIFF(DAY, c.lastOnboardingReminderSentAt, NOW()) as days_since_last_reminder
FROM companies c
WHERE c.onboardingCompleted = false
  AND c.onboardingRemindersSent >= 3
  AND TIMESTAMPDIFF(DAY, c.lastOnboardingReminderSentAt, NOW()) >= 7
ORDER BY c.lastOnboardingReminderSentAt ASC;

-- Get statistics on reminder emails sent
SELECT 
  'Email Verification' as reminder_type,
  COUNT(*) as total_users,
  SUM(CASE WHEN emailVerificationRemindersSent = 0 THEN 1 ELSE 0 END) as no_reminders_sent,
  SUM(CASE WHEN emailVerificationRemindersSent = 1 THEN 1 ELSE 0 END) as first_reminder_sent,
  SUM(CASE WHEN emailVerificationRemindersSent = 2 THEN 1 ELSE 0 END) as second_reminder_sent,
  SUM(CASE WHEN emailVerificationRemindersSent >= 3 THEN 1 ELSE 0 END) as third_plus_reminders_sent
FROM users
WHERE emailVerified = false
UNION ALL
SELECT 
  'Onboarding' as reminder_type,
  COUNT(*) as total_companies,
  SUM(CASE WHEN onboardingRemindersSent = 0 THEN 1 ELSE 0 END) as no_reminders_sent,
  SUM(CASE WHEN onboardingRemindersSent = 1 THEN 1 ELSE 0 END) as first_reminder_sent,
  SUM(CASE WHEN onboardingRemindersSent = 2 THEN 1 ELSE 0 END) as second_reminder_sent,
  SUM(CASE WHEN onboardingRemindersSent >= 3 THEN 1 ELSE 0 END) as third_plus_reminders_sent
FROM companies
WHERE onboardingCompleted = false;

-- ============================================================================
-- END OF SQL MIGRATION QUERIES
-- ============================================================================

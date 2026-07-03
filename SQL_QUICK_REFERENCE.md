# SQL Quick Reference - Reminder Email System

## Database Changes Overview

### New Columns Added

#### Users Table (2 new columns)
```sql
ALTER TABLE users ADD COLUMN emailVerificationRemindersSent INT DEFAULT 0;
ALTER TABLE users ADD COLUMN lastEmailVerificationReminderSentAt DATETIME NULL;
```

#### Companies Table (2 new columns)
```sql
ALTER TABLE companies ADD COLUMN onboardingRemindersSent INT DEFAULT 0;
ALTER TABLE companies ADD COLUMN lastOnboardingReminderSentAt DATETIME NULL;
```

---

## Essential Queries

### 1. Get Users Needing Email Verification Reminders

```sql
SELECT 
  id,
  email,
  firstName,
  createdAt,
  emailVerificationRemindersSent,
  lastEmailVerificationReminderSentAt
FROM users
WHERE emailVerified = false
ORDER BY createdAt DESC;
```

### 2. Get Companies Needing Onboarding Reminders

```sql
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
```

### 3. Update User Reminder Count

```sql
UPDATE users 
SET emailVerificationRemindersSent = emailVerificationRemindersSent + 1,
    lastEmailVerificationReminderSentAt = NOW()
WHERE id = 'user_id_here' AND emailVerified = false;
```

### 4. Stop User Email Verification Reminders

```sql
UPDATE users 
SET emailVerificationRemindersSent = 0,
    lastEmailVerificationReminderSentAt = NULL
WHERE id = 'user_id_here';
```

### 5. Update Company Reminder Count

```sql
UPDATE companies 
SET onboardingRemindersSent = onboardingRemindersSent + 1,
    lastOnboardingReminderSentAt = NOW()
WHERE id = 'company_id_here' AND onboardingCompleted = false;
```

### 6. Stop Company Onboarding Reminders

```sql
UPDATE companies 
SET onboardingRemindersSent = 0,
    lastOnboardingReminderSentAt = NULL,
    onboardingCompleted = true
WHERE id = 'company_id_here';
```

---

## Advanced Queries

### Get Users Needing First Email Verification Reminder (15 minutes)

```sql
SELECT 
  id,
  email,
  firstName,
  createdAt,
  TIMESTAMPDIFF(MINUTE, createdAt, NOW()) as minutes_since_signup
FROM users
WHERE emailVerified = false
  AND emailVerificationRemindersSent = 0
  AND TIMESTAMPDIFF(MINUTE, createdAt, NOW()) >= 15
  AND TIMESTAMPDIFF(MINUTE, createdAt, NOW()) < 16;
```

### Get Users Needing Second Email Verification Reminder (1 day)

```sql
SELECT 
  id,
  email,
  firstName,
  createdAt,
  TIMESTAMPDIFF(DAY, createdAt, NOW()) as days_since_signup
FROM users
WHERE emailVerified = false
  AND emailVerificationRemindersSent = 1
  AND TIMESTAMPDIFF(DAY, createdAt, NOW()) >= 1
  AND TIMESTAMPDIFF(DAY, createdAt, NOW()) < 2;
```

### Get Users Needing Third Email Verification Reminder (7 days)

```sql
SELECT 
  id,
  email,
  firstName,
  createdAt,
  TIMESTAMPDIFF(DAY, createdAt, NOW()) as days_since_signup
FROM users
WHERE emailVerified = false
  AND emailVerificationRemindersSent = 2
  AND TIMESTAMPDIFF(DAY, createdAt, NOW()) >= 7
  AND TIMESTAMPDIFF(DAY, createdAt, NOW()) < 8;
```

### Get Users Needing Weekly Email Verification Reminders

```sql
SELECT 
  id,
  email,
  firstName,
  emailVerificationRemindersSent,
  lastEmailVerificationReminderSentAt,
  TIMESTAMPDIFF(DAY, lastEmailVerificationReminderSentAt, NOW()) as days_since_last_reminder
FROM users
WHERE emailVerified = false
  AND emailVerificationRemindersSent >= 3
  AND TIMESTAMPDIFF(DAY, lastEmailVerificationReminderSentAt, NOW()) >= 7;
```

### Get Companies Needing First Onboarding Reminder (1 day)

```sql
SELECT 
  c.id,
  c.name,
  c.email,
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
  AND TIMESTAMPDIFF(DAY, MIN(u.emailVerifiedAt), NOW()) < 2;
```

### Get Companies Needing Weekly Onboarding Reminders

```sql
SELECT 
  id,
  name,
  email,
  onboardingRemindersSent,
  lastOnboardingReminderSentAt,
  TIMESTAMPDIFF(DAY, lastOnboardingReminderSentAt, NOW()) as days_since_last_reminder
FROM companies
WHERE onboardingCompleted = false
  AND onboardingRemindersSent >= 3
  AND TIMESTAMPDIFF(DAY, lastOnboardingReminderSentAt, NOW()) >= 7;
```

---

## Statistics Queries

### Get Reminder Email Statistics

```sql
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
```

---

## Index Creation

### Create Performance Indexes

```sql
-- Email verification reminders index
CREATE INDEX idx_users_emailVerified_emailVerificationRemindersSent 
ON users(emailVerified, emailVerificationRemindersSent);

-- Onboarding reminders index
CREATE INDEX idx_companies_onboardingCompleted_onboardingRemindersSent 
ON companies(onboardingCompleted, onboardingRemindersSent);

-- Timestamp-based query indexes
CREATE INDEX idx_users_lastEmailVerificationReminderSentAt 
ON users(lastEmailVerificationReminderSentAt);

CREATE INDEX idx_companies_lastOnboardingReminderSentAt 
ON companies(lastOnboardingReminderSentAt);
```

---

## Rollback Queries

### Remove All Changes (If Needed)

```sql
-- Drop indexes
DROP INDEX idx_users_emailVerified_emailVerificationRemindersSent ON users;
DROP INDEX idx_companies_onboardingCompleted_onboardingRemindersSent ON companies;
DROP INDEX idx_users_lastEmailVerificationReminderSentAt ON users;
DROP INDEX idx_companies_lastOnboardingReminderSentAt ON companies;

-- Remove columns from users table
ALTER TABLE users DROP COLUMN emailVerificationRemindersSent;
ALTER TABLE users DROP COLUMN lastEmailVerificationReminderSentAt;

-- Remove columns from companies table
ALTER TABLE companies DROP COLUMN onboardingRemindersSent;
ALTER TABLE companies DROP COLUMN lastOnboardingReminderSentAt;
```

---

## Column Details

### Users Table

| Column | Type | Default | Nullable | Purpose |
|--------|------|---------|----------|---------|
| emailVerificationRemindersSent | INT | 0 | No | Counter for verification reminders sent |
| lastEmailVerificationReminderSentAt | DATETIME | NULL | Yes | Timestamp of last verification reminder |

### Companies Table

| Column | Type | Default | Nullable | Purpose |
|--------|------|---------|----------|---------|
| onboardingRemindersSent | INT | 0 | No | Counter for onboarding reminders sent |
| lastOnboardingReminderSentAt | DATETIME | NULL | Yes | Timestamp of last onboarding reminder |

---

## Usage Examples

### Example 1: Check User Reminder Status

```sql
SELECT 
  id,
  email,
  firstName,
  emailVerified,
  emailVerificationRemindersSent,
  lastEmailVerificationReminderSentAt
FROM users
WHERE id = 'user_123';
```

### Example 2: Check Company Reminder Status

```sql
SELECT 
  id,
  name,
  onboardingCompleted,
  onboardingRemindersSent,
  lastOnboardingReminderSentAt
FROM companies
WHERE id = 'company_456';
```

### Example 3: Get All Users with Reminder History

```sql
SELECT 
  id,
  email,
  firstName,
  emailVerificationRemindersSent,
  lastEmailVerificationReminderSentAt
FROM users
WHERE emailVerificationRemindersSent > 0
ORDER BY lastEmailVerificationReminderSentAt DESC;
```

### Example 4: Get All Companies with Reminder History

```sql
SELECT 
  id,
  name,
  onboardingRemindersSent,
  lastOnboardingReminderSentAt
FROM companies
WHERE onboardingRemindersSent > 0
ORDER BY lastOnboardingReminderSentAt DESC;
```

---

## Notes

- All timestamps use `DATETIME` format (MySQL)
- Default values are set to 0 for counters and NULL for timestamps
- Indexes are created for performance optimization
- Use `TIMESTAMPDIFF()` for time-based calculations
- All queries are compatible with MySQL 5.7+

---

## See Also

- `SQL_MIGRATION_QUERIES.sql` - Complete SQL migration file
- `FINAL_CORRECTED_GUIDE.md` - Implementation guide
- `READY_TO_DEPLOY.md` - Deployment checklist

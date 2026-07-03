# SQL Migration Summary

## Quick Overview

### New Columns (4 total)

**Users Table:**
```sql
ALTER TABLE users ADD COLUMN emailVerificationRemindersSent INT DEFAULT 0;
ALTER TABLE users ADD COLUMN lastEmailVerificationReminderSentAt DATETIME NULL;
```

**Companies Table:**
```sql
ALTER TABLE companies ADD COLUMN onboardingRemindersSent INT DEFAULT 0;
ALTER TABLE companies ADD COLUMN lastOnboardingReminderSentAt DATETIME NULL;
```

---

## How to Apply

### Option 1: Using Prisma (Recommended)
```bash
npx prisma migrate dev --name add_reminder_email_fields
```

This will:
- Generate migration file
- Apply SQL changes
- Update database
- Regenerate Prisma client

### Option 2: Manual SQL Execution

1. Open your database client (MySQL Workbench, phpMyAdmin, etc.)
2. Run the queries from `SQL_MIGRATION_QUERIES.sql`
3. Verify columns were added

### Option 3: Using Command Line

```bash
mysql -u username -p database_name < SQL_MIGRATION_QUERIES.sql
```

---

## Verify Changes

### Check Users Table
```sql
DESCRIBE users;
-- Look for: emailVerificationRemindersSent, lastEmailVerificationReminderSentAt
```

### Check Companies Table
```sql
DESCRIBE companies;
-- Look for: onboardingRemindersSent, lastOnboardingReminderSentAt
```

---

## Column Specifications

### emailVerificationRemindersSent
- **Type:** INT
- **Default:** 0
- **Nullable:** No
- **Purpose:** Counter for verification reminders
- **Values:** 0 (none), 1 (first), 2 (second), 3+ (third & weekly)

### lastEmailVerificationReminderSentAt
- **Type:** DATETIME
- **Default:** NULL
- **Nullable:** Yes
- **Purpose:** Timestamp of last verification reminder
- **Usage:** Calculate next weekly reminder

### onboardingRemindersSent
- **Type:** INT
- **Default:** 0
- **Nullable:** No
- **Purpose:** Counter for onboarding reminders
- **Values:** 0 (none), 1 (first), 2 (second), 3+ (third & weekly)

### lastOnboardingReminderSentAt
- **Type:** DATETIME
- **Default:** NULL
- **Nullable:** Yes
- **Purpose:** Timestamp of last onboarding reminder
- **Usage:** Calculate next weekly reminder

---

## Essential Queries

### Get Users Needing Reminders
```sql
SELECT id, email, firstName, emailVerificationRemindersSent
FROM users
WHERE emailVerified = false
ORDER BY createdAt DESC;
```

### Get Companies Needing Reminders
```sql
SELECT id, name, onboardingRemindersSent
FROM companies
WHERE onboardingCompleted = false
ORDER BY createdAt DESC;
```

### Update User Reminder
```sql
UPDATE users 
SET emailVerificationRemindersSent = emailVerificationRemindersSent + 1,
    lastEmailVerificationReminderSentAt = NOW()
WHERE id = 'user_id' AND emailVerified = false;
```

### Update Company Reminder
```sql
UPDATE companies 
SET onboardingRemindersSent = onboardingRemindersSent + 1,
    lastOnboardingReminderSentAt = NOW()
WHERE id = 'company_id' AND onboardingCompleted = false;
```

### Stop User Reminders
```sql
UPDATE users 
SET emailVerificationRemindersSent = 0,
    lastEmailVerificationReminderSentAt = NULL
WHERE id = 'user_id';
```

### Stop Company Reminders
```sql
UPDATE companies 
SET onboardingRemindersSent = 0,
    lastOnboardingReminderSentAt = NULL,
    onboardingCompleted = true
WHERE id = 'company_id';
```

---

## Performance Indexes

```sql
-- Email verification index
CREATE INDEX idx_users_emailVerified_emailVerificationRemindersSent 
ON users(emailVerified, emailVerificationRemindersSent);

-- Onboarding index
CREATE INDEX idx_companies_onboardingCompleted_onboardingRemindersSent 
ON companies(onboardingCompleted, onboardingRemindersSent);

-- Timestamp indexes
CREATE INDEX idx_users_lastEmailVerificationReminderSentAt 
ON users(lastEmailVerificationReminderSentAt);

CREATE INDEX idx_companies_lastOnboardingReminderSentAt 
ON companies(lastOnboardingReminderSentAt);
```

---

## Files Provided

- `SQL_MIGRATION_QUERIES.sql` - Complete SQL migration file
- `SQL_QUICK_REFERENCE.md` - Quick reference guide
- `SQL_SUMMARY.md` - This file

---

## Next Steps

1. **Apply Migration**
   ```bash
   npx prisma migrate dev --name add_reminder_email_fields
   ```

2. **Verify Changes**
   ```sql
   DESCRIBE users;
   DESCRIBE companies;
   ```

3. **Test Queries**
   ```sql
   SELECT * FROM users WHERE emailVerified = false;
   SELECT * FROM companies WHERE onboardingCompleted = false;
   ```

4. **Deploy Application**
   - Install dependencies
   - Add environment variables
   - Initialize cron jobs
   - Test with admin API

---

## Troubleshooting

### Column Already Exists
```
Error: Duplicate column name
```
**Solution:** Columns may already exist. Check with `DESCRIBE` command.

### Permission Denied
```
Error: Access denied for user
```
**Solution:** Ensure database user has ALTER TABLE permissions.

### Connection Failed
```
Error: Can't connect to MySQL server
```
**Solution:** Verify DATABASE_URL in .env and database is running.

---

## Rollback (If Needed)

```sql
-- Drop indexes
DROP INDEX idx_users_emailVerified_emailVerificationRemindersSent ON users;
DROP INDEX idx_companies_onboardingCompleted_onboardingRemindersSent ON companies;
DROP INDEX idx_users_lastEmailVerificationReminderSentAt ON users;
DROP INDEX idx_companies_lastOnboardingReminderSentAt ON companies;

-- Remove columns
ALTER TABLE users DROP COLUMN emailVerificationRemindersSent;
ALTER TABLE users DROP COLUMN lastEmailVerificationReminderSentAt;
ALTER TABLE companies DROP COLUMN onboardingRemindersSent;
ALTER TABLE companies DROP COLUMN lastOnboardingReminderSentAt;
```

---

## Summary

✅ 4 new columns added (2 to users, 2 to companies)
✅ 4 performance indexes created
✅ All queries provided
✅ Ready for deployment

**Recommended:** Use Prisma migration for automatic handling.

---

See `SQL_MIGRATION_QUERIES.sql` for complete SQL file with all queries.

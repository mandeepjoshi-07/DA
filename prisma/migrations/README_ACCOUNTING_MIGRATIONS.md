# Accounting System Migrations

This document explains how to use the accounting system migration scripts.

## Files

1. **20250201000000_add_accounting_tables.sql** - Creates all accounting tables
2. **20250201000001_seed_default_account_groups.sql** - Seeds default account groups (manual execution)
3. **20250201000002_drop_accounting_tables.sql** - Drops all accounting tables (rollback)
4. **20250201000003_add_tally_integration_tables.sql** - Creates Tally integration tables
5. **20250201000004_drop_tally_integration_tables.sql** - Drops Tally integration tables (rollback)

## Migration Steps

### Step 1: Create Tables

Run the main migration script to create all accounting tables:

```bash
# Using MySQL client
mysql -u your_username -p your_database < prisma/migrations/20250201000000_add_accounting_tables.sql

# Or using MySQL Workbench / phpMyAdmin
# Open and execute: prisma/migrations/20250201000000_add_accounting_tables.sql
```

This will create:
- `account_groups` - Chart of accounts groups
- `account_heads` - Account heads
- `ledgers` - Ledger accounts
- `vouchers` - Voucher master
- `voucher_entries` - Voucher line items
- `voucher_attachments` - Voucher attachments
- `financial_years` - Financial year management

### Step 1.5: Create Tally Integration Tables (Optional)

If you need Tally integration features:

```bash
mysql -u your_username -p your_database < prisma/migrations/20250201000003_add_tally_integration_tables.sql
```

This will create:
- `tally_connections` - Tally connection configurations (local & remote)
- `tally_syncs` - Tally sync history and status
- `tally_mappings` - Entity mappings between system and Tally

### Step 2: Seed Default Account Groups

You have two options to seed default account groups:

#### Option A: Using TypeScript Seed Script (Recommended)

```bash
# Seed for all existing companies
npx tsx prisma/seed-account-groups.ts

# Or seed via API (for specific company)
# POST /api/accounts/seed
```

#### Option B: Using SQL Script (Manual)

1. Open `prisma/migrations/20250201000001_seed_default_account_groups.sql`
2. Replace `YOUR_COMPANY_ID_HERE` with your actual company ID
3. Execute the script:

```bash
mysql -u your_username -p your_database < prisma/migrations/20250201000001_seed_default_account_groups.sql
```

**Note:** The SQL script includes checks to:
- Verify company exists
- Skip seeding if groups already exist
- Provide clear error messages

### Step 3: Verify Migration

Check if tables were created:

```sql
SHOW TABLES LIKE 'account_%';
SHOW TABLES LIKE 'voucher%';
SHOW TABLES LIKE 'financial_%';
```

Check if account groups were seeded:

```sql
SELECT COUNT(*) as group_count 
FROM account_groups 
WHERE companyId = 'YOUR_COMPANY_ID' AND isSystem = TRUE;
```

## Rollback (Drop Tables)

⚠️ **WARNING: This will delete ALL accounting data!**

### Rollback Accounting Tables

If you need to rollback the accounting migration:

```bash
mysql -u your_username -p your_database < prisma/migrations/20250201000002_drop_accounting_tables.sql
```

The drop script will:
1. Disable foreign key checks
2. Drop all accounting tables in correct order
3. Re-enable foreign key checks
4. Show verification status

### Rollback Tally Integration Tables

If you need to rollback the Tally integration:

```bash
mysql -u your_username -p your_database < prisma/migrations/20250201000004_drop_tally_integration_tables.sql
```

⚠️ **WARNING: This will delete ALL Tally integration data!**

## Troubleshooting

### Error: Foreign Key Constraint

If you get foreign key errors, make sure:
1. You're dropping tables in the correct order (use the drop script)
2. No other tables reference accounting tables

### Error: Table Already Exists

If tables already exist:
- Use `DROP TABLE IF EXISTS` before creating (or use the drop script first)
- Or modify the CREATE statements to use `CREATE TABLE IF NOT EXISTS` (already included)

### Error: Company Not Found

When seeding:
- Verify the company ID exists in the `companies` table
- Check the company ID format (should match your database)

### Seed Script Not Working

If the seed script fails:
1. Check company ID is correct
2. Verify account_groups table exists
3. Check if groups already exist (script will skip if they do)
4. Review error messages in the script output

## Manual Verification Queries

### Check All Accounting Tables

```sql
SELECT 
  TABLE_NAME,
  TABLE_ROWS,
  CREATE_TIME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN (
    'account_groups',
    'account_heads',
    'ledgers',
    'vouchers',
    'voucher_entries',
    'voucher_attachments',
    'financial_years',
    'tally_connections',
    'tally_syncs',
    'tally_mappings'
  )
ORDER BY TABLE_NAME;
```

### Check Account Groups Structure

```sql
SELECT 
  ag1.name as 'Main Group',
  ag2.name as 'Sub Group',
  ag3.name as 'Sub-Sub Group',
  ag1.type,
  ag1.isSystem
FROM account_groups ag1
LEFT JOIN account_groups ag2 ON ag2.parentId = ag1.id
LEFT JOIN account_groups ag3 ON ag3.parentId = ag2.id
WHERE ag1.parentId IS NULL
  AND ag1.companyId = 'YOUR_COMPANY_ID'
ORDER BY ag1.type, ag1.name, ag2.name, ag3.name;
```

### Count Account Groups by Company

```sql
SELECT 
  c.name as company_name,
  COUNT(DISTINCT ag.id) as total_groups,
  COUNT(DISTINCT CASE WHEN ag.isSystem = TRUE THEN ag.id END) as system_groups,
  COUNT(DISTINCT CASE WHEN ag.isSystem = FALSE THEN ag.id END) as custom_groups
FROM companies c
LEFT JOIN account_groups ag ON ag.companyId = c.id
GROUP BY c.id, c.name
ORDER BY c.name;
```

## Next Steps

After migration:
1. ✅ Tables created
2. ✅ Default account groups seeded
3. ✅ Test API endpoints
4. ✅ Create account heads
5. ✅ Create vouchers
6. ✅ Generate financial statements
7. ✅ (Optional) Configure Tally connections
8. ✅ (Optional) Test Tally sync operations

## Support

If you encounter issues:
1. Check error messages carefully
2. Verify database permissions
3. Ensure all foreign key relationships are correct
4. Review the Prisma schema for reference


# Maintenance Templates Migration and Seeding

This document explains how to set up maintenance templates for inventory items using a **master template system**.

## Master Template System

The system uses a **master template** approach where:
- **Master templates** are stored once with `companyId = null` (shared across all companies)
- When a company is created, master templates are automatically copied to that company
- Companies can see and use both master templates and their own company-specific templates
- Master templates cannot be edited or deleted by regular users (only by super admin)

## Migration

### Step 1: Run the Migration

Run the migration SQL file to create the necessary database tables and columns:

```bash
# Option 1: Using MySQL client directly
mysql -u your_username -p your_database < prisma/migrations/add_maintenance_templates.sql

# Option 2: Using Prisma migrate (recommended)
npx prisma migrate dev --name add_maintenance_templates
```

The migration will:
- Create the `maintenance_templates` table (with `companyId` nullable for master templates)
- Add `maintenanceTemplateId` column to `inventory_items` table
- Add `inventoryItemId` and `maintenanceTemplateId` columns to `maintenance_records` table
- Create necessary indexes and foreign key constraints

### Step 2: Generate Prisma Client

After running the migration, regenerate the Prisma client:

```bash
npx prisma generate
```

## Seeding Master Templates

Predefined master maintenance templates are available for the following inventory item categories:

- **AC Systems**: Monthly, Quarterly, and Annual maintenance templates
- **Ductwork**: Quarterly inspection and Annual cleaning templates
- **Equipment**: Monthly check and Quarterly service templates
- **Controls**: Monthly inspection and Quarterly calibration templates
- **Fittings**: Quarterly inspection template
- **Insulation**: Annual inspection template
- **Tools**: Monthly inspection template
- **Hardware**: Quarterly inspection template

### Step 1: Create Master Templates

Run the seed script to create master templates (stored with `companyId = null`):

```bash
npm run db:seed:maintenance-templates
```

This will:
1. Create master templates (shared across all companies)
2. Copy master templates to all existing companies
3. Skip templates that already exist (prevents duplicates)

### Step 2: Automatic Template Copying

**For New Companies**: Master templates are automatically copied when:
- A new company is created via registration (`/api/auth/register`)
- A new company is created by super admin (`/api/super-admin/tenants`)

**For Existing Companies**: Use the seed script or API endpoint:

```bash
# Copy master templates to your company via API
curl -X POST http://localhost:3000/api/maintenance-templates/seed \
  -H "Content-Type: application/json" \
  -H "Cookie: your-auth-cookie" \
  -d '{}'
```

The seed script will automatically:
- Create master templates if they don't exist
- Copy them to all existing companies
- Skip companies that already have the templates

## Template Details

### AC Systems Templates

1. **AC System - Monthly Inspection** (Monthly, High Priority)
   - Duration: 120 minutes
   - Tasks: Filter cleaning, coil inspection, refrigerant check, etc.

2. **AC System - Quarterly Service** (Quarterly, High Priority)
   - Duration: 240 minutes
   - Tasks: Deep cleaning, refrigerant adjustment, system optimization, etc.

3. **AC System - Annual Maintenance** (Yearly, Critical Priority)
   - Duration: 480 minutes
   - Tasks: Complete system overhaul, efficiency testing, component replacement, etc.

### Ductwork Templates

1. **Ductwork - Quarterly Inspection** (Quarterly, Medium Priority)
   - Duration: 180 minutes
   - Tasks: Visual inspection, leak detection, airflow measurement, etc.

2. **Ductwork - Annual Cleaning** (Yearly, High Priority)
   - Duration: 360 minutes
   - Tasks: Complete cleaning, leak repair, system balancing, etc.

### Equipment Templates

1. **HVAC Equipment - Monthly Check** (Monthly, Medium Priority)
   - Duration: 90 minutes
   - Tasks: Equipment inspection, compressor check, performance monitoring, etc.

2. **HVAC Equipment - Quarterly Service** (Quarterly, High Priority)
   - Duration: 300 minutes
   - Tasks: Complete service, belt replacement, calibration, etc.

### Controls Templates

1. **Control System - Monthly Inspection** (Monthly, Medium Priority)
   - Duration: 60 minutes
   - Tasks: Thermostat testing, sensor check, control wiring inspection, etc.

2. **Control System - Quarterly Calibration** (Quarterly, High Priority)
   - Duration: 180 minutes
   - Tasks: Sensor calibration, programming updates, system optimization, etc.

### Other Categories

- **Fittings**: Quarterly inspection (120 minutes)
- **Insulation**: Annual inspection (180 minutes)
- **Tools**: Monthly inspection (60 minutes)
- **Hardware**: Quarterly inspection (90 minutes)

## Usage

After seeding, you can:

1. **View templates** - Companies can see both master templates and their own company-specific templates
2. **Assign templates to inventory items** when creating or editing them in the dashboard
3. **Automatic maintenance record creation** - When an inventory item with a template is added to a project, maintenance records will be automatically created based on the template's frequency
4. **Create custom templates** - Companies can create their own templates (stored with their `companyId`)
5. **Edit/Delete custom templates** - Companies can only edit/delete their own templates, not master templates

## Notes

- **Master templates** are shared across all companies (stored with `companyId = null`)
- **Company templates** are company-specific (stored with the company's `companyId`)
- When a company is created, master templates are automatically copied to that company
- The seed script will skip templates that already exist to prevent duplicates
- Master templates cannot be edited or deleted by regular users
- Maintenance records are automatically scheduled based on the template's frequency when items are added to projects
- Companies can create their own custom templates in addition to using master templates


# Role & Permission System — DuctArchitect

**Last Updated:** 10 April 2026  
**Status:** Plan ready, implementation pending

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Database Structure](#2-database-structure)
3. [Two Panels — Alag Kaise Hain](#3-two-panels--alag-kaise-hain)
4. [Permission Types — Kya Hain](#4-permission-types--kya-hain)
5. [Abhi Kya Hota Hai (Current Flow)](#5-abhi-kya-hota-hai-current-flow)
6. [Kya Problem Hai (Current Bugs)](#6-kya-problem-hai-current-bugs)
7. [Naya Plan — Kya Banayenge](#7-naya-plan--kya-banayenge)
8. [HrmsRole aur User.role — Fark Kya Hai](#8-hrmsrole-aur-userrole--fark-kya-hai)
9. [Linking — Dono Panels Kaise Connect Honge](#9-linking--dono-panels-kaise-connect-honge)
10. [Old Users — Impact Nahi Hoga](#10-old-users--impact-nahi-hoga)
11. [Files Jo Change Hongi](#11-files-jo-change-hongi)
12. [SQL Queries](#12-sql-queries)
13. [Implementation Order](#13-implementation-order)

---

## 1. System Overview

DuctArchitect mein **do alag panels** hain jo ek hi database use karte hain:

```
┌─────────────────────────┐        ┌─────────────────────────┐
│   SUPER-ADMIN PANEL      │        │     ADMIN PANEL          │
│  /super-admin/users      │        │  /management/users       │
│                          │        │                          │
│  Platform-wide users     │        │  Apni company ke users   │
│  manage karo             │        │  manage karo             │
│                          │        │                          │
│  Login: super_admin role │        │  Login: admin role        │
└─────────────┬────────────┘        └────────────┬────────────┘
              │                                   │
              │     SAME DATABASE                 │
              └────────────┬──────────────────────┘
                           │
                    ┌──────▼──────┐
                    │  User Table  │
                    │  (MySQL)     │
                    └─────────────┘
```

---

## 2. Database Structure

### User Table (relevant fields)

```
User {
  id              String
  email           String    (unique)
  firstName       String
  lastName        String
  password        String    (bcrypt hashed)
  role            String    default("user")
                            values: "super_admin", "owner", "admin",
                                    "manager", "technician", "worker",
                                    "hr_admin", "user"
  permissions     Json?     // Array of FeatureModule keys
                            // Example: ["PROJECTS", "FINANCIAL", "DASHBOARD"]
                            // null for workers
  companyId       String?   // Belongs to which company
  isActive        Boolean
}
```

### HrmsRole Table (hrms_roles)

```
HrmsRole {
  id                  String
  name                String    // "Manager", "Technician"
  slug                String    // "manager", "technician"
  color               String    // "blue", "orange"
  companyId           String    // Company-specific
  isActive            Boolean
  defaultPermissions  Json?     // NAYI FIELD (add karni hai)
                                // Example: ["PROJECTS","INVENTORY"]
}
```

### Company Table (relevant fields)

```
Company {
  id                          String
  name                        String
  workStagesEnabled           Boolean   default(true)
  workStagePermissionEnabled  Boolean   default(false)
  allowedWorkStages           Json?     // Work stages permission
}
```

---

## 3. Two Panels — Alag Kaise Hain

### Super-Admin Panel (`/super-admin`)

- **Kaun use karta hai:** Duct Architect ka apna team (platform owner)
- **Kya kar sakta hai:** Sabhi companies ke users dekh/create/edit/delete kar sakta hai
- **Auth check:** `user.role === 'super_admin'`
- **API route:** `POST /api/super-admin/users`

### Admin Panel (`/management/users`)

- **Kaun use karta hai:** Kisi company ka admin
- **Kya kar sakta hai:** Sirf apni company ke users manage kar sakta hai
- **Auth check:** `user.companyId` match hona chahiye
- **API route:** `POST /api/admin/users`

---

## 4. Permission Types — Kya Hain

### 4A. FeatureModule (Sidebar Access)

Ye 16 modules hain jo sidebar mein show/hide control karte hain.  
**File:** `lib/enums/feature-module.ts`

| Key | Label (UI mein) | Sidebar Item |
|-----|-----------------|--------------|
| DASHBOARD | Dashboard Management | Dashboard |
| PROJECTS | Project Management | Projects |
| ENQUIRIES | Enquiry Management | CRM |
| FINANCIAL | Financial Management | Financial |
| OPERATIONS | Operation Management | Operations |
| MANAGEMENT | User Management | Management |
| MOBILE_APP | Mobile App Access | Workers |
| WORKER_TRACKING | Worker Tracking Management | Projects sub-item |
| SUPPLIERS | Supplier Management | Catalog & Procurement |
| PURCHASE_ORDERS | Purchase Orders | Catalog & Procurement |
| RECEIVING | Receiving Order | Catalog & Procurement |
| INVENTORY | Inventory Management | Catalog & Procurement |
| MAINTENANCE | Maintenance Management | Operations |
| ACCOUNTS | Accounts Management | Accounts |
| AI_ASSISTANT | AI Assistant | AI Assistant |
| HRMS | HRMS Management | HRMS |

**Sidebar check logic:**
```javascript
// app-sidebar.tsx
const hasPermission = (module) => {
  if (user.role === 'admin' || user.role === 'super_admin') return true  // Full access
  return user.permissions.some(p => p.toUpperCase() === module.toUpperCase())
}
```

**Matlab:** Admin aur Super Admin ko bina permission ke sab dikhta hai.  
Baaki sabko (manager, technician, etc.) sirf wahi dikhta hai jo unke `User.permissions` array mein hai.

### 4B. System Role

`User.role` ek simple string field hai. Ye define karta hai ki user ka base role kya hai:

| Role | Kiske liye | Sidebar access |
|------|-----------|----------------|
| super_admin | Platform owner | Sab (bypass) |
| owner | Company owner | Sab (bypass) |
| admin | Company admin | Sab (bypass) |
| manager | Project manager | Sirf permissions array ke hisaab se |
| hr_admin | HR team | Sirf permissions array ke hisaab se |
| technician | Field technician | Sirf permissions array ke hisaab se |
| worker | Field worker | Kuch nahi (always null) |
| user | Generic user | Sirf permissions array ke hisaab se |

### 4C. HrmsRole (HRMS Module Only)

Ye alag hai — sirf HRMS module mein use hota hai (employee cards, departments).  
`User.role` se koi direct connection nahi hai.  
Ye `hrms_roles` table mein per-company store hota hai.

---

## 5. Abhi Kya Hota Hai (Current Flow)

### Super-Admin se User Create Karna

```
1. Super-admin "Add User" dialog kholeta hai
2. Role select karta hai: "manager"
3. Permissions checkbox dikhti hain (8 English strings):
   - "All Access"
   - "Project Management"
   - "Project View"
   - "Inventory Management"
   - "Inventory View"
   - "User Management"
   - "Reports"
   - "Settings"
4. Admin manually check karta hai: "Project Management", "Reports"
5. Save → DB mein: User.permissions = ["Project Management", "Reports"]
6. Koi auto-fill NAHI hoti role ke hisaab se
```

### Admin Panel se User Create Karna

```
1. Admin "Add User" dialog kholeta hai
2. Role select karta hai: "manager"
3. Permissions checkbox dikhti hain (16 FeatureModule modules):
   - DASHBOARD, PROJECTS, ENQUIRIES, FINANCIAL, ...
4. Admin manually check karta hai: PROJECTS, ENQUIRIES
5. Save → DB mein: User.permissions = ["PROJECTS", "ENQUIRIES"]
6. Koi auto-fill NAHI hoti role ke hisaab se
```

### Sidebar Permissions Check

```
User login karta hai
       ↓
JWT token mein: { userId, role, companyId }
       ↓
AuthContext mein user.permissions load hoti hain
       ↓
Sidebar render hota hai:
  hasPermission("PROJECTS") →
    user.permissions.includes("PROJECTS") ? show : hide
```

---

## 6. Kya Problem Hai (Current Bugs)

### Bug 1: Format Mismatch (Super-Admin vs Sidebar)

```
Super-admin ne store kiya:    ["Project Management", "Reports"]
Sidebar expect karta hai:     ["PROJECTS", "ACCOUNTS"]

Comparison:
"PROJECT MANAGEMENT" === "PROJECTS" → FALSE ❌

Result: Super-admin se create kiya user sidebar mein
        koi bhi nav item nahi dekh pata (sirf jo bypass hain: admin/super_admin)
```

### Bug 2: Koi Auto-fill Nahi

```
Admin "manager" role select karta hai
→ Permissions mein kuch bhi pre-select nahi hota
→ Admin ko manually sab check karna padta hai
→ Agar bhool gaya → user ke paas koi permission nahi
→ User login karta hai → blank sidebar
```

### Bug 3: getRolePermissions Function Dead Hai

```javascript
// app/api/super-admin/users/route.ts mein ye function hai:
function getRolePermissions(role) {
  return { manager: ["Project Management", "Reports"], ... }[role]
}

// LEKIN YE KABHI CALL NAHI HOTA!
// POST handler mein sirf ye hai:
permissionsData = permissions  // Jo UI se aaya wo directly save
// getRolePermissions() → dead code ❌
```

### Bug 4: HrmsRole aur Permissions — Zero Connection

```
Admin HRMS → Roles page pe "Manager" role banata hai
→ Ye sirf hrms_roles table mein save hota hai
→ Jab user create hota hai "manager" role se
→ HrmsRole ka koi effect nahi padta permissions pe
→ Dono systems ek dusre se completely alag hain
```

---

## 7. Naya Plan — Kya Banayenge

### Step 1: Common Permission Constant File

**File:** `lib/constants/role-permissions.ts` (nayi file)

```typescript
export const SYSTEM_ROLE_DEFAULTS: Record<string, string[]> = {
  owner: [
    "DASHBOARD","PROJECTS","ENQUIRIES","FINANCIAL","OPERATIONS",
    "MANAGEMENT","MOBILE_APP","WORKER_TRACKING","SUPPLIERS",
    "PURCHASE_ORDERS","RECEIVING","INVENTORY","MAINTENANCE",
    "ACCOUNTS","AI_ASSISTANT","HRMS"
  ],
  admin: [
    // Same as owner - full access
    "DASHBOARD","PROJECTS","ENQUIRIES","FINANCIAL","OPERATIONS",
    "MANAGEMENT","MOBILE_APP","WORKER_TRACKING","SUPPLIERS",
    "PURCHASE_ORDERS","RECEIVING","INVENTORY","MAINTENANCE",
    "ACCOUNTS","AI_ASSISTANT","HRMS"
  ],
  manager: [
    "DASHBOARD","PROJECTS","ENQUIRIES","OPERATIONS",
    "WORKER_TRACKING","INVENTORY"
  ],
  hr_admin: [
    "DASHBOARD","HRMS","MANAGEMENT"
  ],
  technician: [
    "DASHBOARD","PROJECTS","MOBILE_APP"
  ],
  user: [
    "DASHBOARD","PROJECTS"
  ],
  worker: []  // Always null - code enforced
}
```

**Ye file kahan use hogi:**
- Super-admin panel: role select → auto-fill
- Admin panel: role select → base defaults
- APIs: reference ke liye

---

### Step 2: HrmsRole mein defaultPermissions Column

```sql
ALTER TABLE `hrms_roles`
  ADD COLUMN `defaultPermissions` JSON NULL;
```

**Kya hoga:**
- Admin HRMS → Roles page pe har role ke liye permissions set kar sakta hai
- Ye company-specific hai — har company apne hisaab se customize kare
- Ye `SYSTEM_ROLE_DEFAULTS` ko override karta hai

---

### Step 3: HRMS Roles Page — Edit Dialog Update

**File:** `app/(admin)/hrms/roles/page.tsx`

Edit role dialog mein permission checkboxes add karo:

```
┌─────────────────────────────────────────────────────┐
│  Edit Role: Manager                                  │
│  Name: [Manager]        Color: [Blue ▼]             │
│                                                      │
│  Default Permissions (is role se user banane pe      │
│  ye permissions auto-fill hongi):                    │
│                                                      │
│  ☑ Dashboard            ☑ Projects                  │
│  ☑ Enquiries            ☑ Operations                │
│  ☑ Worker Tracking      ☑ Inventory                 │
│  ☐ Financial            ☐ Management                │
│  ☐ Suppliers            ☐ Purchase Orders           │
│  ☐ Receiving            ☐ Maintenance               │
│  ☐ Accounts             ☐ AI Assistant              │
│  ☐ HRMS                 ☐ Mobile App                │
│                                                      │
│  Note: Ye defaults hain. Individual user ke          │
│  permissions alag ho sakte hain.                     │
│                                                      │
│  [Cancel]               [Save Role]                  │
└─────────────────────────────────────────────────────┘
```

**Save hoga:** `hrms_roles.defaultPermissions = ["DASHBOARD","PROJECTS",...]`

---

### Step 4: Admin Panel — User Create/Edit Auto-fill

**File:** `app/(admin)/users/page.tsx`

Role select karte hi:

```
Role: "Manager" select kiya
           ↓
Step A: SYSTEM_ROLE_DEFAULTS["manager"] lo
        = ["DASHBOARD","PROJECTS","ENQUIRIES","OPERATIONS","WORKER_TRACKING","INVENTORY"]
           ↓
Step B: GET /api/hrms/roles → company ki Manager role ki defaultPermissions lo
        (agar admin ne HRMS → Roles page pe customize ki hain)
           ↓
Step C: Agar company ne custom defaults set ki hain → wo use karo
        Agar nahi → SYSTEM_ROLE_DEFAULTS use karo
           ↓
Permission checkboxes auto-fill ho jaate hain
           ↓
Admin chahaye to manually koi bhi check/uncheck kar sakta hai
           ↓
Save → User.permissions = FeatureModule keys (e.g. ["DASHBOARD","PROJECTS"])
```

---

### Step 5: Super-Admin Panel — Fix Both Issues

**File:** `app/super-admin/users/page.tsx`

```
Abhi (broken):                    Baad mein (fixed):
8 English strings                 16 FeatureModule checkboxes
No auto-fill                      Auto-fill from SYSTEM_ROLE_DEFAULTS
Saves: "Project Management"       Saves: "PROJECTS"
```

**Add/Edit User dialog change:**

```
Role: "Manager" select karo
      ↓
Permissions auto-fill:
☑ Dashboard Management    (DASHBOARD)
☑ Project Management      (PROJECTS)
☑ Enquiry Management      (ENQUIRIES)
☑ Operation Management    (OPERATIONS)
☑ Worker Tracking         (WORKER_TRACKING)
☑ Inventory Management    (INVENTORY)
☐ Financial Management    (FINANCIAL)
☐ User Management         (MANAGEMENT)
... (baaki unchecked)

Save → User.permissions = ["DASHBOARD","PROJECTS","ENQUIRIES",...]
```

---

### Step 6: Backward Compatibility (Old Users Fix)

**File:** `components/app-sidebar.tsx`

Old users jinke permissions English strings mein hain unke liye ek map:

```javascript
const LEGACY_PERMISSION_MAP: Record<string, string> = {
  "all access":            "ALL",        // admin/super_admin bypass anyway
  "project management":    "PROJECTS",
  "project view":          "PROJECTS",
  "inventory management":  "INVENTORY",
  "inventory view":        "INVENTORY",
  "user management":       "MANAGEMENT",
  "reports":               "FINANCIAL",
  "settings":              "MANAGEMENT",
}

const normalizePermission = (p: string): string => {
  const lower = p.toLowerCase()
  return LEGACY_PERMISSION_MAP[lower] || p.toUpperCase()
}

// hasPermission mein use karo:
const hasPermission = (module) => {
  if (isAdminRole) return true
  return user.permissions.some(p =>
    normalizePermission(p) === module.toUpperCase()
  )
}
```

**Matlab:** Old users ka koi DB record nahi badlega. Sirf sidebar comparison smart hoga.

---

## 8. HrmsRole aur User.role — Fark Kya Hai

Ye ek confusing point hai, isliye clearly explain kar rahe hain:

```
┌─────────────────────────────────────────────────────────────────────┐
│                    USER.ROLE (System Role)                           │
│                                                                      │
│  User model ka ek string field hai                                   │
│  Values: "admin", "manager", "technician", "worker", etc.           │
│  JWT mein store hota hai                                             │
│  Sidebar access, API checks ke liye use hota hai                     │
│  Database: users.role column                                         │
│                                                                      │
│  Example: user.role = "manager"                                      │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                    HrmsRole (HRMS Module Role)                       │
│                                                                      │
│  Alag table hai: hrms_roles                                          │
│  Company-specific hain (har company ke apne roles)                  │
│  HRMS module mein employee department ke liye use hota hai           │
│  Employee card pe "Manager", "HR", "Technician" dikhata hai         │
│  User.role se koi foreign key nahi hai                               │
│                                                                      │
│  Example: hrms_roles = [{name: "Manager", slug: "manager"}]         │
└─────────────────────────────────────────────────────────────────────┘

Connection:
  - Dono mein "manager" slug/value same hai (intentional)
  - Admin HRMS → Roles page pe Manager role ka defaultPermissions set kare
  - Jab "manager" role se user banao → HrmsRole.defaultPermissions use karo
  - Ye ek soft link hai, hard foreign key nahi
```

---

## 9. Linking — Dono Panels Kaise Connect Honge

```
┌──────────────────────────────────────────────────────────────────┐
│                    SUPER-ADMIN PANEL                              │
│                                                                   │
│  Role select karo (manager)                                       │
│        ↓                                                          │
│  SYSTEM_ROLE_DEFAULTS["manager"] → auto-fill permissions          │
│  (platform-wide defaults, code mein hardcoded)                    │
│        ↓                                                          │
│  Super admin override kar sakta hai                               │
│        ↓                                                          │
│  Save → User.permissions = ["DASHBOARD","PROJECTS",...]           │
└──────────────────────────────────────────────────────────────────┘
                              │
                              │ Same DB
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                    USER TABLE                                     │
│                                                                   │
│  user.role = "manager"                                            │
│  user.permissions = ["DASHBOARD","PROJECTS","ENQUIRIES",...]      │
│                                                                   │
│  Dono panels se create ho — same format, same table              │
└──────────────────────────────────────────────────────────────────┘
                              │
                              │ JWT mein load
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│                    SIDEBAR                                        │
│                                                                   │
│  hasPermission("PROJECTS") → "PROJECTS" in user.permissions?     │
│  → YES → Projects nav item dikhao                                │
│  → NO  → Hide                                                     │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                    ADMIN PANEL                                    │
│                                                                   │
│  Role select karo (manager)                                       │
│        ↓                                                          │
│  Step 1: SYSTEM_ROLE_DEFAULTS["manager"] → base defaults          │
│        ↓                                                          │
│  Step 2: GET /api/hrms/roles → company ki Manager role            │
│          HrmsRole.defaultPermissions → company-custom override    │
│        ↓                                                          │
│  Step 3: Admin manually check/uncheck kar sakta hai               │
│        ↓                                                          │
│  Save → User.permissions = FeatureModule keys                    │
└──────────────────────────────────────────────────────────────────┘
                    ↕
┌──────────────────────────────────────────────────────────────────┐
│                    HRMS ROLES TABLE                               │
│                                                                   │
│  hrms_roles:                                                      │
│  { slug: "manager", defaultPermissions: ["PROJECTS","HRMS",...] } │
│                                                                   │
│  Admin HRMS → Roles page pe set karta hai                        │
│  Company-specific custom defaults                                 │
└──────────────────────────────────────────────────────────────────┘
```

---

## 10. Old Users — Impact Nahi Hoga

| User Type | Current State | After Change |
|-----------|--------------|--------------|
| Admin se create, FeatureModule keys hain | ["PROJECTS","FINANCIAL"] | Zero change ✓ |
| Super-admin se create, English strings hain | ["Project Management"] | Sidebar mein backward-compat map laga do — DB nahi badlega |
| Worker — null permissions | null | Zero change ✓ |
| Admin/super_admin role — bypass | Sab dikhta hai | Zero change ✓ |
| Naye users (baad mein create honge) | — | Auto-fill milegi, FeatureModule keys store hongi ✓ |

**Note:** Koi bhi existing `User.permissions` record DB mein nahi badlega. Sirf naye users ke creation flow mein auto-fill aayegi.

---

## 11. Files Jo Change Hongi

| File | Change | Status |
|------|--------|--------|
| `prisma/schema.prisma` | HrmsRole mein `defaultPermissions Json?` add karo | Pending |
| `lib/constants/role-permissions.ts` | Nayi file — SYSTEM_ROLE_DEFAULTS | Pending |
| `app/api/hrms/roles/route.ts` | GET mein `defaultPermissions` column return karo | Pending |
| `app/api/hrms/roles/[id]/route.ts` | PUT/PATCH — defaultPermissions save karo | Pending |
| `app/(admin)/hrms/roles/page.tsx` | Edit dialog mein permission checkboxes | Pending |
| `app/(admin)/users/page.tsx` | Role select → auto-fill permissions | Pending |
| `app/super-admin/users/page.tsx` | 8 strings → 16 FeatureModule + auto-fill | Pending |
| `app/api/super-admin/users/route.ts` | getRolePermissions fix, FeatureModule keys use | Pending |
| `components/app-sidebar.tsx` | Legacy string backward-compat map | Pending |

---

## 12. SQL Queries

```sql
-- Step 1: HrmsRole table mein defaultPermissions column add karo
ALTER TABLE `hrms_roles`
  ADD COLUMN `defaultPermissions` JSON NULL;

-- Step 2: Existing roles ke liye defaults seed karo
-- (Ye optional hai — admin HRMS page se bhi kar sakta hai)

UPDATE hrms_roles
SET defaultPermissions = JSON_ARRAY(
  'DASHBOARD','PROJECTS','ENQUIRIES','FINANCIAL','OPERATIONS',
  'MANAGEMENT','MOBILE_APP','WORKER_TRACKING','SUPPLIERS',
  'PURCHASE_ORDERS','RECEIVING','INVENTORY','MAINTENANCE',
  'ACCOUNTS','AI_ASSISTANT','HRMS'
)
WHERE slug = 'admin';

UPDATE hrms_roles
SET defaultPermissions = JSON_ARRAY(
  'DASHBOARD','PROJECTS','ENQUIRIES','OPERATIONS','WORKER_TRACKING','INVENTORY'
)
WHERE slug = 'manager';

UPDATE hrms_roles
SET defaultPermissions = JSON_ARRAY(
  'DASHBOARD','HRMS','MANAGEMENT'
)
WHERE slug = 'hr_admin';

UPDATE hrms_roles
SET defaultPermissions = JSON_ARRAY(
  'DASHBOARD','PROJECTS','MOBILE_APP'
)
WHERE slug = 'technician';

UPDATE hrms_roles
SET defaultPermissions = JSON_ARRAY(
  'DASHBOARD','PROJECTS'
)
WHERE slug = 'user';

UPDATE hrms_roles
SET defaultPermissions = JSON_ARRAY()
WHERE slug = 'worker';
```

---

## 13. Implementation Order

```
Priority 1 — Bug fix (Super-admin format mismatch)
  → components/app-sidebar.tsx mein legacy map add karo
  → app/super-admin/users/page.tsx → FeatureModule checkboxes
  → app/api/super-admin/users/route.ts → FeatureModule keys use karo
  (Ye live bug hai — super-admin se create kiye users ka sidebar broken hai)

Priority 2 — HrmsRole defaultPermissions
  → SQL ALTER TABLE chalao
  → prisma/schema.prisma update karo
  → app/api/hrms/roles/route.ts update karo
  → app/(admin)/hrms/roles/page.tsx mein edit dialog update karo

Priority 3 — Auto-fill in User creation
  → lib/constants/role-permissions.ts nayi file banao
  → app/(admin)/users/page.tsx mein auto-fill logic
  → app/super-admin/users/page.tsx mein auto-fill logic
```

---

## Quick Reference

### Role → Default Permissions (System Defaults)

| Role | Default Permissions |
|------|-------------------|
| owner | All 16 modules |
| admin | All 16 modules |
| manager | DASHBOARD, PROJECTS, ENQUIRIES, OPERATIONS, WORKER_TRACKING, INVENTORY |
| hr_admin | DASHBOARD, HRMS, MANAGEMENT |
| technician | DASHBOARD, PROJECTS, MOBILE_APP |
| user | DASHBOARD, PROJECTS |
| worker | None (always null) |

### Permission Key → Sidebar Nav Item

| Permission Key | Sidebar Section Shown |
|---------------|----------------------|
| DASHBOARD | Dashboard |
| PROJECTS | Projects |
| WORKER_TRACKING | Projects (worker tracking sub-item) |
| ENQUIRIES | CRM |
| INVENTORY | Catalog & Procurement |
| SUPPLIERS | Catalog & Procurement |
| PURCHASE_ORDERS | Catalog & Procurement |
| RECEIVING | Catalog & Procurement |
| FINANCIAL | Financial |
| OPERATIONS | Operations |
| MANAGEMENT | Management |
| HRMS | HRMS |
| MOBILE_APP | Workers |
| AI_ASSISTANT | AI Assistant |
| ACCOUNTS | Accounts |
| MAINTENANCE | Operations (sub-item) |
| AMC_SERVICE | AMC (Dashboard, Upcoming Service, Alerts) |

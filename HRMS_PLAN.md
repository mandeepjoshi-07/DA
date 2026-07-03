# HRMS Module — Complete Integration Plan
# DuctArchitect Project
# Date: 26 Feb 2026

================================================================================

## OVERVIEW

HRMS ko existing codebase mein integrate karna hai jisme:
- Employees = Users hi honge (same `users` table)
- `role` field multiple values support karega (breaking change se bachna hai)
- Sidebar mein ek naya HRMS section aayega
- Existing Management section aur existing user data bilkul safe rahega

================================================================================

## PART 1 — DATABASE CHANGES (Backward Compatible)

### 1.1 — `users` Table mein naye HRMS fields add karo

Ye sab fields NULL default hain — purana data zero effect.

```sql
ALTER TABLE users ADD COLUMN employeeId        VARCHAR(50)  NULL;
ALTER TABLE users ADD COLUMN designation       VARCHAR(100) NULL;
ALTER TABLE users ADD COLUMN dateOfJoining     DATE         NULL;
ALTER TABLE users ADD COLUMN dateOfBirth       DATE         NULL;
ALTER TABLE users ADD COLUMN gender            VARCHAR(20)  NULL;
ALTER TABLE users ADD COLUMN address           TEXT         NULL;
ALTER TABLE users ADD COLUMN emergencyContact  JSON         NULL;
ALTER TABLE users ADD COLUMN employeeStatus    VARCHAR(30)  DEFAULT 'active';
-- employeeStatus values: active / inactive / on_leave / resigned

ALTER TABLE users ADD COLUMN hrDepartmentId    VARCHAR(50)  NULL;
-- FK to new Department table (added later)

ALTER TABLE users ADD COLUMN profilePicture    VARCHAR(500) NULL;
ALTER TABLE users ADD COLUMN bankDetails       JSON         NULL;
ALTER TABLE users ADD COLUMN documents         JSON         NULL;
```

---

### 1.2 — Multiple Roles Support (ZERO breaking change)

Current: `role` ek single String field hai (e.g., "admin", "user")
Problem: Ek user ko multiple roles assign karne hain

SOLUTION: Ek naya `roles` JSON field add karo — existing `role` field ko TOUCH MAT KARO.

```sql
ALTER TABLE users ADD COLUMN roles JSON NULL;
-- Example: ["admin", "hr_admin"]
-- Example: ["user", "dept_manager"]
-- NULL = old behavior, existing `role` field use hoga
```

Logic:
- roles = NULL  →  old behavior, `role` field use hoga (existing users safe)
- roles = set   →  new multi-role behavior
- Existing code sab `role` field read karta hai → ZERO BREAKAGE

Helper functions (lib/auth.ts mein add karo):

```typescript
export function getUserRoles(user: User): string[] {
  if (user.roles && Array.isArray(user.roles)) {
    return user.roles as string[];
  }
  return [user.role]; // fallback to existing single role
}

export function hasRole(user: User, role: string): boolean {
  return getUserRoles(user).includes(role);
}
```

---

### 1.3 — Naye HRMS Tables

#### Department Table
```sql
CREATE TABLE departments (
  id            VARCHAR(50)  PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  code          VARCHAR(20)  NOT NULL,
  headUserId    VARCHAR(50)  NULL,        -- FK to users.id
  companyId     VARCHAR(50)  NOT NULL,    -- FK to companies.id
  costCenter    VARCHAR(50)  NULL,
  description   TEXT         NULL,
  isActive      BOOLEAN      DEFAULT TRUE,
  createdAt     DATETIME     DEFAULT NOW(),
  updatedAt     DATETIME     ON UPDATE NOW()
);
```

#### LeaveType Table
```sql
CREATE TABLE leave_types (
  id            VARCHAR(50)  PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,    -- Annual, Sick, Casual, etc.
  code          VARCHAR(20)  NOT NULL,
  maxDays       INT          NOT NULL,
  carryForward  BOOLEAN      DEFAULT FALSE,
  companyId     VARCHAR(50)  NOT NULL,
  isActive      BOOLEAN      DEFAULT TRUE,
  createdAt     DATETIME     DEFAULT NOW()
);
```

#### LeaveBalance Table
```sql
CREATE TABLE leave_balances (
  id            VARCHAR(50)  PRIMARY KEY,
  userId        VARCHAR(50)  NOT NULL,    -- FK to users.id
  leaveTypeId   VARCHAR(50)  NOT NULL,    -- FK to leave_types.id
  year          INT          NOT NULL,
  totalDays     DECIMAL(5,1) NOT NULL,
  usedDays      DECIMAL(5,1) DEFAULT 0,
  remainingDays DECIMAL(5,1) NOT NULL,
  companyId     VARCHAR(50)  NOT NULL,
  UNIQUE KEY (userId, leaveTypeId, year)
);
```

#### LeaveApplication Table
```sql
CREATE TABLE leave_applications (
  id            VARCHAR(50)  PRIMARY KEY,
  userId        VARCHAR(50)  NOT NULL,    -- FK to users.id (applicant)
  leaveTypeId   VARCHAR(50)  NOT NULL,    -- FK to leave_types.id
  startDate     DATE         NOT NULL,
  endDate       DATE         NOT NULL,
  totalDays     DECIMAL(5,1) NOT NULL,
  reason        TEXT         NULL,
  status        VARCHAR(20)  DEFAULT 'pending',
  -- status values: pending / approved / rejected / cancelled
  approverId    VARCHAR(50)  NULL,        -- FK to users.id (manager/HR)
  approvedAt    DATETIME     NULL,
  remarks       TEXT         NULL,
  companyId     VARCHAR(50)  NOT NULL,
  createdAt     DATETIME     DEFAULT NOW(),
  updatedAt     DATETIME     ON UPDATE NOW()
);
```

#### SalaryStructure Table
```sql
CREATE TABLE salary_structures (
  id            VARCHAR(50)  PRIMARY KEY,
  userId        VARCHAR(50)  NOT NULL,    -- FK to users.id
  companyId     VARCHAR(50)  NOT NULL,
  basic         DECIMAL(10,2) DEFAULT 0,
  hra           DECIMAL(10,2) DEFAULT 0,
  conveyance    DECIMAL(10,2) DEFAULT 0,
  medical       DECIMAL(10,2) DEFAULT 0,
  bonus         DECIMAL(10,2) DEFAULT 0,
  pfDeduction   DECIMAL(10,2) DEFAULT 0,
  esiDeduction  DECIMAL(10,2) DEFAULT 0,
  tdsDeduction  DECIMAL(10,2) DEFAULT 0,
  effectiveFrom DATE         NOT NULL,
  isActive      BOOLEAN      DEFAULT TRUE,
  createdAt     DATETIME     DEFAULT NOW()
);
```

#### Payslip Table
```sql
CREATE TABLE payslips (
  id              VARCHAR(50)  PRIMARY KEY,
  userId          VARCHAR(50)  NOT NULL,    -- FK to users.id
  companyId       VARCHAR(50)  NOT NULL,
  month           INT          NOT NULL,    -- 1-12
  year            INT          NOT NULL,
  grossSalary     DECIMAL(10,2) NOT NULL,
  totalDeductions DECIMAL(10,2) NOT NULL,
  netSalary       DECIMAL(10,2) NOT NULL,
  components      JSON         NULL,        -- full breakdown
  status          VARCHAR(20)  DEFAULT 'draft',
  -- status: draft / processed / paid
  generatedAt     DATETIME     NULL,
  paidAt          DATETIME     NULL,
  createdAt       DATETIME     DEFAULT NOW(),
  UNIQUE KEY (userId, month, year)
);
```

================================================================================

## PART 2 — FEATURE MODULE ENUM UPDATE

File: lib/enums/feature-module.ts

Add karo:
```typescript
export enum FeatureModule {
  // ... existing values unchanged ...
  HRMS = 'HRMS',   // <-- sirf ye ek line add karo
}
```

FeatureModulesDropdown mein bhi add karo:
```typescript
{ key: 'HRMS', label: 'HRMS Management' },
```

================================================================================

## PART 3 — SIDEBAR UPDATE

File: components/app-sidebar.tsx

Management section ke BAAD ye block add karo:

```typescript
{
  title: "HRMS",
  url: "#",
  icon: Users2,
  module: FeatureModule.HRMS,
  items: [
    { title: "Employees",        url: "/hrms/employees" },
    { title: "Departments",      url: "/hrms/departments" },
    { title: "Leave Management", url: "/hrms/leaves" },
    { title: "Attendance",       url: "/hrms/attendance" },
    { title: "Payroll",          url: "/hrms/payroll" },
    { title: "Reports",          url: "/hrms/reports" },
  ],
},
```

NOTE: Existing Management section (/users, /clients) bilkul UNCHANGED rahega.

================================================================================

## PART 4 — HRMS mein USERS kaise dikhenge

Management → Users  = system users (existing, unchanged)
HRMS → Employees    = same users table ka data, but HR view with extra fields

API:
  GET /api/hrms/employees
  → prisma.user.findMany({ where: { companyId }, include: { department: true } })
  → Returns users with HR-specific fields (employeeId, designation, etc.)

Ek hi table, do alag views — koi duplication nahi.

================================================================================

## PART 5 — FOLDER STRUCTURE (New Files Only)

```
app/
└── (admin)/
    └── hrms/
        ├── employees/
        │   ├── page.tsx            (employee list — like existing users page)
        │   └── [id]/page.tsx       (employee detail / edit)
        ├── departments/
        │   └── page.tsx
        ├── leaves/
        │   ├── page.tsx            (leave applications list)
        │   └── apply/page.tsx      (apply leave form)
        ├── attendance/
        │   └── page.tsx
        ├── payroll/
        │   ├── page.tsx            (payroll processing)
        │   └── payslips/page.tsx
        └── reports/
            └── page.tsx

app/api/
└── hrms/
    ├── employees/
    │   ├── route.ts                (GET list, POST create)
    │   └── [id]/route.ts           (GET, PUT, DELETE)
    ├── departments/
    │   └── route.ts
    ├── leaves/
    │   ├── route.ts
    │   └── [id]/approve/route.ts
    ├── attendance/
    │   └── route.ts
    ├── payroll/
    │   └── route.ts
    └── payslips/
        └── route.ts
```

================================================================================

## PART 6 — ROLE SYSTEM (Multi-Role)

### Naye HRMS Roles

| Role Value    | Description                                      |
|---------------|--------------------------------------------------|
| hr_admin      | Full HRMS access                                 |
| dept_manager  | Apne department ki team dekh sakta hai           |
| employee      | Self-service (apni leaves, payslips dekh sakta)  |
| payroll_admin | Payroll module full access                       |

### Existing roles — UNTOUCHED:
admin, manager, user, technician, worker, blogger — sab as-is kaam karte rahenge.

### Permission Matrix

| Module          | hr_admin | dept_manager | employee | payroll_admin |
|-----------------|----------|--------------|----------|---------------|
| Employee Mgmt   | Full     | View Own     | Profile  | No            |
| Leave Mgmt      | Full     | Team Only    | Self     | No            |
| Attendance      | Full     | Team Only    | Self     | View          |
| Payroll         | View     | No           | Own Only | Full          |
| Departments     | Full     | Own Dept     | No       | No            |

================================================================================

## PART 7 — EMPLOYEE CREATE = USER CREATE

Jab HR ek naya employee create kare:

```
1. HRMS → New Employee form submit karo
2. API: POST /api/hrms/employees
3. Backend steps:
   a. prisma.user.create({
        ...employeeData,
        role: "user",
        roles: ["employee"],
        companyId: currentCompanyId
      })
   b. employeeId auto-generate karo (EMP-001, EMP-002...)
   c. Department assign karo
   d. Welcome email send karo
4. Employee ab system mein login kar sakta hai
5. Default mein sirf HRMS module ka access milega
```

================================================================================

## PART 8 — PRISMA SCHEMA CHANGES

schema.prisma mein ye add karo:

```prisma
model User {
  // ... existing fields unchanged ...

  // New HRMS fields (all optional — backward compatible)
  employeeId       String?
  designation      String?
  dateOfJoining    DateTime?
  dateOfBirth      DateTime?
  gender           String?
  address          String?
  emergencyContact Json?
  employeeStatus   String?   @default("active")
  hrDepartmentId   String?
  profilePicture   String?
  bankDetails      Json?
  documents        Json?
  roles            Json?     // Array of role strings — new multi-role support

  // New HRMS relations
  hrDepartment     Department?          @relation("DepartmentEmployees", fields: [hrDepartmentId], references: [id])
  managedDept      Department[]         @relation("DepartmentHead")
  leaveBalances    LeaveBalance[]
  leaveApplications LeaveApplication[]  @relation("LeaveApplicant")
  approvedLeaves   LeaveApplication[]   @relation("LeaveApprover")
  salaryStructures SalaryStructure[]
  payslips         Payslip[]
}

model Department {
  id          String   @id @default(cuid())
  name        String
  code        String
  headUserId  String?
  companyId   String
  costCenter  String?
  description String?
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  head        User?    @relation("DepartmentHead", fields: [headUserId], references: [id])
  employees   User[]   @relation("DepartmentEmployees")
  company     Company  @relation(fields: [companyId], references: [id])

  @@map("departments")
}

model LeaveType {
  id           String   @id @default(cuid())
  name         String
  code         String
  maxDays      Int
  carryForward Boolean  @default(false)
  companyId    String
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())

  balances     LeaveBalance[]
  applications LeaveApplication[]
  company      Company @relation(fields: [companyId], references: [id])

  @@map("leave_types")
}

model LeaveBalance {
  id            String    @id @default(cuid())
  userId        String
  leaveTypeId   String
  year          Int
  totalDays     Float
  usedDays      Float     @default(0)
  remainingDays Float
  companyId     String

  user          User      @relation(fields: [userId], references: [id])
  leaveType     LeaveType @relation(fields: [leaveTypeId], references: [id])

  @@unique([userId, leaveTypeId, year])
  @@map("leave_balances")
}

model LeaveApplication {
  id          String    @id @default(cuid())
  userId      String
  leaveTypeId String
  startDate   DateTime
  endDate     DateTime
  totalDays   Float
  reason      String?
  status      String    @default("pending")
  approverId  String?
  approvedAt  DateTime?
  remarks     String?
  companyId   String
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  user        User      @relation("LeaveApplicant", fields: [userId], references: [id])
  approver    User?     @relation("LeaveApprover", fields: [approverId], references: [id])
  leaveType   LeaveType @relation(fields: [leaveTypeId], references: [id])

  @@map("leave_applications")
}

model SalaryStructure {
  id           String   @id @default(cuid())
  userId       String
  companyId    String
  basic        Float    @default(0)
  hra          Float    @default(0)
  conveyance   Float    @default(0)
  medical      Float    @default(0)
  bonus        Float    @default(0)
  pfDeduction  Float    @default(0)
  esiDeduction Float    @default(0)
  tdsDeduction Float    @default(0)
  effectiveFrom DateTime
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())

  user         User     @relation(fields: [userId], references: [id])

  @@map("salary_structures")
}

model Payslip {
  id              String    @id @default(cuid())
  userId          String
  companyId       String
  month           Int
  year            Int
  grossSalary     Float
  totalDeductions Float
  netSalary       Float
  components      Json?
  status          String    @default("draft")
  generatedAt     DateTime?
  paidAt          DateTime?
  createdAt       DateTime  @default(now())

  user            User      @relation(fields: [userId], references: [id])

  @@unique([userId, month, year])
  @@map("payslips")
}
```

================================================================================

## PART 9 — IMPLEMENTATION PHASES

### Phase 1 — Foundation (Week 1-2)
  [ ] Prisma schema update: users table mein HRMS fields add karo
  [ ] Prisma schema update: roles JSON field add karo
  [ ] Naye models add karo: Department, LeaveType, LeaveBalance, LeaveApplication
  [ ] Migration run karo: npx prisma migrate dev
  [ ] FeatureModule.HRMS add karo in lib/enums/feature-module.ts
  [ ] Sidebar mein HRMS section add karo
  [ ] /hrms/employees page banao (existing users ka HR view)
  [ ] /api/hrms/employees route banao

### Phase 2 — Departments & Leave (Week 3-4)
  [ ] Department CRUD pages + API
  [ ] Leave Types configuration page
  [ ] Leave Application form
  [ ] Leave Approval workflow (Manager → HR)
  [ ] Leave Balance tracking + display

### Phase 3 — Attendance (Week 5)
  [ ] Web clock-in/out
  [ ] Mobile GPS check-in (existing workers app se integrate)
  [ ] Attendance reports (daily/monthly)

### Phase 4 — Payroll (Week 6-8)
  [ ] SalaryStructure model + CRUD
  [ ] Payslip model + processing engine
  [ ] Payroll run (monthly processing)
  [ ] Payslip PDF generation
  [ ] TDS/PF/ESI auto-calculations
  [ ] Integration with existing Accounts module (voucher auto-create)

### Phase 5 — Reports & Polish (Week 9)
  [ ] HRMS Dashboard widgets:
      - Today's Attendance count
      - Pending Leave Requests
      - Leave Balances summary
      - Upcoming Birthdays
  [ ] Standard Reports:
      - Employee Master List
      - Leave Summary (Dept-wise / Monthly)
      - Attendance Register
      - Payroll Register
      - Absenteeism Report
  [ ] Export to Excel / PDF

================================================================================

## PART 10 — KEY DECISIONS SUMMARY

| Decision           | Approach                                  | Reason                              |
|--------------------|-------------------------------------------|-------------------------------------|
| Employees = Users  | Same users table, extra nullable fields   | No duplication, single login        |
| Multiple roles     | New roles JSON field, old role untouched  | Zero breaking change                |
| Existing data      | All new fields are NULL default           | Old records unaffected              |
| Sidebar            | New HRMS section, Management unchanged    | Clean separation                    |
| Attendance         | Extend existing attendance system         | Reuse existing mobile app           |
| Payroll            | Integrate with existing Accounts module   | Vouchers auto-create on payroll run |
| Permissions        | New HRMS FeatureModule                    | Same permission system as all mods  |

================================================================================

## PART 11 — FILES TO MODIFY (Existing)

| File                              | Change                              |
|-----------------------------------|-------------------------------------|
| prisma/schema.prisma              | Add HRMS fields + new models        |
| lib/enums/feature-module.ts       | Add HRMS enum value                 |
| components/app-sidebar.tsx        | Add HRMS nav section                |
| lib/auth.ts                       | Add getUserRoles(), hasRole() utils  |

## FILES TO CREATE (New)

| File                                      | Purpose                     |
|-------------------------------------------|-----------------------------|
| app/(admin)/hrms/employees/page.tsx       | Employee list page          |
| app/(admin)/hrms/employees/[id]/page.tsx  | Employee detail page        |
| app/(admin)/hrms/departments/page.tsx     | Department management       |
| app/(admin)/hrms/leaves/page.tsx          | Leave applications list     |
| app/(admin)/hrms/leaves/apply/page.tsx    | Apply leave form            |
| app/(admin)/hrms/attendance/page.tsx      | Attendance page             |
| app/(admin)/hrms/payroll/page.tsx         | Payroll processing          |
| app/(admin)/hrms/payroll/payslips/page.tsx| Payslips list               |
| app/(admin)/hrms/reports/page.tsx         | HRMS reports                |
| app/api/hrms/employees/route.ts           | Employees API               |
| app/api/hrms/employees/[id]/route.ts      | Single employee API         |
| app/api/hrms/departments/route.ts         | Departments API             |
| app/api/hrms/leaves/route.ts              | Leaves API                  |
| app/api/hrms/leaves/[id]/approve/route.ts | Leave approval API          |
| app/api/hrms/attendance/route.ts          | Attendance API              |
| app/api/hrms/payroll/route.ts             | Payroll API                 |
| app/api/hrms/payslips/route.ts            | Payslips API                |

================================================================================
END OF PLAN
================================================================================

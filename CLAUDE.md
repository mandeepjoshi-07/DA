# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
npm run dev              # Start dev server (Next.js)
npm run dev:socket       # Start dev server with Socket.IO
npm run build            # Production build (8 GB memory limit)
npm run lint             # ESLint (non-blocking — exits 0 even with warnings)
npm run lint:fix         # Auto-fix lint issues

# Database
npm run db:migrate       # Run Prisma migrations (creates migration history)
npm run db:generate      # Regenerate Prisma client after schema changes
npm run db:push          # Push schema changes without migration history
npm run db:seed          # Seed core data
npm run db:seed:maintenance-templates  # Seed maintenance templates

# Cron jobs (manual trigger for testing)
npm run cron:maintenance      # Maintenance reminders
npm run cron:overdue          # Process overdue items
npm run cron:auto-clockout    # Auto clock-out attendance
npm run cron:backup           # DB backup (runs every 3h in prod)

# Test utilities
npm run test:email            # Test SMTP email sending
npm run test:notifications    # Test Firebase push notifications
npm run test:security-headers # Verify security headers
npm run test:procurement-flow # Test procurement workflow
```

**Important for DB schema changes**: Never run `db:push` without confirmation. Always provide the raw SQL `ALTER TABLE` command for the developer to review and run manually first, then run `db:generate` to regenerate the Prisma client.

---

## Architecture

**Stack**: Next.js App Router (React 19), TypeScript, Prisma ORM, MySQL, Tailwind CSS, shadcn/ui

**Purpose**: SaaS platform for HVAC project management — duct design, heat load calculations, project/inventory management, maintenance scheduling, HRMS, accounting (Tally ERP integration), billing.

### Route Structure

```
app/
  (admin)/          — All protected dashboard pages (auth-gated via layout.tsx)
  api/              — 80+ REST API route handlers, each folder = one resource
  auth/             — Public auth pages (login, register, reset password)
  super-admin/      — Super-admin only pages (quotations, plans, etc.)
  (root)/           — Public marketing pages (home, pricing, blog)
```

### Request / Response Flow

1. Client → `lib/axios.ts` (custom Axios instance with interceptors)
2. Request interceptor: injects JWT from `localStorage` into `Authorization: Bearer` header. Uses `window.location.origin` as `baseURL` in browser (prevents CORS with www vs non-www).
3. Response interceptor: auto-shows error toasts (per-request `suppressErrorToast` flag to opt out), handles 401 by clearing token + redirecting to `/auth/login`, exposes typed `errorType`, `userMessage`, `validationDetails` on errors.
4. API route handler: validates with Zod, calls `lib/services/` service layer
5. Service layer: uses `prisma` from `lib/db.ts` (singleton pattern to avoid hot-reload connection leaks)
6. All DB queries **must** be scoped by `companyId` — multi-tenant isolation

### Auth Pattern in API Routes

```ts
import { getAuthenticatedUser } from "@/lib/auth"
// or for workers:
import { getAuthenticatedWorker } from "@/lib/auth"

const user = await getAuthenticatedUser(request)
if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
// user.companyId is guaranteed once authenticated
```

JWT tokens: 7-day expiry, stored in `localStorage` as `authToken`. Worker tokens use `workerToken` cookie as fallback.

### Plan / Subscription Gating

Two layers:
- **Client-side**: `FeatureLimitsContext` + `useFeatureLimits()` hook — cached, used for UI gating
- **Server-side**: `lib/middleware/plan-check.ts` → `requireActivePlan(request, feature?)` or `checkPlanLimits()` — call in POST API handlers

Feature keys come from `lib/enums/feature-module.ts` → `FeatureModule` enum (e.g., `FeatureModule.MAINTENANCE`).

### Route Permission Mapping

Defined in `app/(admin)/layout.tsx` — `ROUTE_PERMISSIONS` maps URL paths to permission strings. User permissions are stored as a JSON array on `User.permissions`. Roles defined in `docs/role-permission-system.md`.

### State Management

| Context | Purpose |
|---------|---------|
| `AuthContext` | Current user session, login/logout |
| `CacheContext` | Cross-component cache invalidation signals |
| `FeatureLimitsContext` | Per-plan feature availability (cached) |
| `NavPreferencesContext` | Sidebar UI preferences |

Custom hooks in `hooks/` wrap contexts and API calls (28 hooks). Key ones: `useAuth`, `useFeatureLimits`, `useSubscription`, `useMaintenance`, `useDebounce`, `usePagination`.

### Key Integrations

| Service | Files | Env Vars |
|---------|-------|---------|
| Razorpay | `lib/razorpay.ts` | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` |
| Firebase FCM | `lib/firebase.ts`, `lib/firebase-admin.ts` | `FIREBASE_*` |
| OpenAI | `lib/ai/` | `OPENAI_API_KEY` |
| Tally ERP | `lib/tally/` | Tally XML sync |
| Nodemailer | `lib/services/email.service.ts` | `SMTP_HOST/PORT/USER/PASS` |
| Google Maps | `components/ui/google-map-picker.tsx` | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` |
| Socket.IO | `lib/socket.ts`, `server.js` | — |
| Mixpanel | `lib/mixpanelClient.ts` | `NEXT_PUBLIC_MIXPANEL_TOKEN` |

### Prisma Schema (~100 models)

Key model groups:
- **Core**: `Company`, `User`, `Plan`, `Project`, `Client`, `Enquiry`
- **HVAC**: `DuctProject`, `DuctCalculation`, `HvacCalculation`
- **Inventory**: `InventoryItem`, `Inventory`, `Supplier`, `PurchaseOrder`, `Receiving`, `StockOut`, `StockOutItem`, `StockReturn`
- **Finance**: `Invoice`, `Payment`, `Voucher`, `AccountHead`, `Ledger`, `AccountGroup`, `FinancialYear`, `BankAccount`
- **HRMS**: `Attendance`, `LeaveType`, `LeaveApplication`, `SalaryStructure`, `Payslip`, `HrmsRole`
- **Ops / Maintenance**: `MaintenanceRecord`, `MaintenanceTemplate`, `ItemMaintenance`, `WorkSession`, `LocationLog`
- **Billing**: `SubscriptionPlan`, `SubscriptionPayment`, `Coupon`, `PaymentTracking`
- **Workflow**: `WorkflowStage`, `WorkflowTask`, `WorkflowStageAssignment`
- **Procurement**: `Procurement`, `ProcurementItem`, `ProcurementTemplate`

`User` model: uses `firstName` + `lastName` — there is **no** `name` field. Display as `` `${firstName} ${lastName}`.trim() ``.

### Cron Jobs

Defined in `lib/cron/`. All crons run at 6 AM daily except backup (every 3 hours). Exposed at `/api/cron/*` for manual HTTP triggering.

### Build Notes

- `typescript.ignoreBuildErrors: true` in `next.config.mjs` — TypeScript errors don't fail production builds.
- `console.*` calls (except `error`/`warn`) are stripped in production builds.
- Build requires `NODE_OPTIONS=--max-old-space-size=8192` (already in script).

---

## Domain Rules

### Inventory Item Categories

**Serviceable** — can have a `MaintenanceTemplate`, will get maintenance records auto-scheduled:
```
AC Systems, Controls, Equipment, Ductwork
```

**Non-serviceable** — must never show the maintenance template field, never schedule maintenance:
```
Refrigerants, Fittings, Hardware, Insulation, Tools, Returnable
```

Pattern to use everywhere:
```ts
const SERVICEABLE_CATEGORIES = ["AC Systems", "Controls", "Equipment", "Ductwork"]
```

The auto-scheduler (`lib/utils/maintenance-scheduler.ts`) explicitly skips `Returnable` items. When a category changes in the item form, clear `maintenanceTemplateId` if the new category is non-serviceable.

### Maintenance Module

**4-screen drill-down** at `/maintenance/client`:
1. All Clients (table with pre-computed counts)
2. Client's Projects
3. Installed Items for a project (StockOut items only)
4. Maintenance Timeline for a specific item

**API** `GET /api/maintenance/client-view` — 3 modes:
- No params → all clients with pre-computed `pendingMaintenanceCount`, `overdueCount`, `totalProjects`
- `?clientId=` or `?clientName=` → Mode 2: projects for a client
- `?clientId=&projectId=` → Mode 3: installed items (StockOut) for a project

**Key files**:
- `app/(admin)/maintenance/client/page.tsx` — 4-screen client drill-down UI
- `app/api/maintenance/client-view/route.ts` — 3-mode API
- `components/maintenance/client-grouped-maintenance.tsx` — "By Client" summary table on main page
- `components/maintenance/maintenance-details-dialog.tsx` — detail modal

**`adminMode` prop on `MaintenanceDetailsDialog`**: `true` → admin UI (assign worker, edit, mark complete, cancel with confirmation). `false` (default) → worker UI (start work / mark done only). Cancel always requires a confirmation dialog before calling `handleCancel()`.

### Status Text Formatting

DB status values use underscores (`in_progress`, `not_started`). CSS `capitalize` does not fix underscores. Always use:
```ts
status.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
```

### Project Stages — Procurement Management

The `ProcurementManagement` component in `app/(admin)/projects/[id]/page.tsx` must only render on stages where `name/title === 'Procurement'`. The `order === 5` fallback can match other stages. Always add explicit name exclusions for `'System Type Recommendation'` and `'Equipment Procurement'`.

### shadcn/ui Dialog — X Button Overlap

`DialogContent` auto-places a close button at `absolute right-4 top-4`. If placing a status badge in the `DialogHeader`, add `pr-10` to the wrapper div to prevent overlap.

### API Error Handling — Silent Requests

To suppress the global error toast for a specific request (e.g., background polls, expected 404s):
```ts
api.get("/api/something", { suppressErrorToast: true })
```

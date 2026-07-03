/**
 * MyDuctArchitectFullSeed.ts
 *
 * Full demo-data seed for DuctArchitect — covers all major pages.
 *
 * Usage:
 *   npm run db:seed:full           — DRY RUN (preview only, no DB writes)
 *   npm run db:seed:full -- --now  — ACTUALLY creates data
 *   npm run db:seed:full -- --clean --now  — Deletes existing [Demo] records first, then seeds
 *
 * Config: Set USER_ID and COMPANY_ID below before running.
 */

import bcrypt from "bcryptjs"
import { prisma } from "../lib/db"

// ─── CONFIGURE BEFORE RUNNING ────────────────────────────────────────────────
const USER_ID: string = "cmnrg3v7h005oshapym1wwm4a"
const COMPANY_ID: string = "cmnrg3uef005mshaphz17ix36"
// ─────────────────────────────────────────────────────────────────────────────

const TAG = "[Demo]"
const isDryRun = !process.argv.includes("--now")
const doClean = process.argv.includes("--clean")

// ─── Helpers ──────────────────────────────────────────────────────────────────

function d(offsetDays: number): Date {
  const dt = new Date()
  dt.setDate(dt.getDate() + offsetDays)
  dt.setHours(0, 0, 0, 0)
  return dt
}

function log(msg: string) { console.log(`  ${msg}`) }
function ok(msg: string) { console.log(`  ✅ ${msg}`) }
function warn(msg: string) { console.log(`  ⚠️  ${msg}`) }
function err(msg: string) { console.error(`  ❌ ${msg}`) }
function sep(title: string) { console.log(`\n${"─".repeat(60)}\n  ${title}\n${"─".repeat(60)}`) }

function printPreview() {
  sep("DRY RUN — Preview of records to be created")
  console.log(`
  TARGET
    User ID   : ${USER_ID}
    Company ID: ${COMPANY_ID}

  RECORDS THAT WILL BE CREATED
  ┌──────────────────────────────────┬────────┐
  │ Entity                           │ Count  │
  ├──────────────────────────────────┼────────┤
  │ Users (workers + manager)        │   4    │
  │ Clients                          │   5    │
  │ Enquiries                        │   3    │
  │ Projects                         │   4    │
  │ WorkflowStages (per project)     │   3ea  │
  │ InventoryItems                   │   6    │
  │ Suppliers                        │   3    │
  │ PurchaseOrders + Items           │   3    │
  │ Inventory (stock entries)        │   6    │
  │ StockOut + Items                 │   3    │
  │ MaintenanceTemplates             │   3    │
  │ MaintenanceRecords               │   5    │
  │ WorkSessions (site check-ins)    │  15    │
  │ MachineContracts                 │   3    │
  │ MachineAssignments               │   3    │
  │ AMC contracts                    │   2    │
  │ AMC machines                     │   4    │
  │ Invoices + Items                 │   4    │
  │ Payments                         │   2    │
  │ FinancialYear                    │   1    │
  │ LeaveTypes                       │   4    │
  │ LeaveBalances (all users)        │  20    │
  │ Attendance records (all users)   │  35    │
  │ SalaryStructure (all users)      │   5    │
  │ Procurements + Items             │   2    │
  └──────────────────────────────────┴────────┘

  DEMO USER CREDENTIALS
    Worker 1  : demo.worker1@demo.com  / Admin@123  (role: worker)
    Worker 2  : demo.worker2@demo.com  / Admin@123  (role: worker)
    Technician: demo.tech1@demo.com    / Admin@123  (role: technician)
    Manager   : demo.manager@demo.com  / Manager@123 (role: manager)

  To actually create the data, run:
    npm run db:seed:full -- --now

  To clean existing [Demo] records first:
    npm run db:seed:full -- --clean --now
`)
}

// ─── Clean existing demo records ─────────────────────────────────────────────

async function cleanDemoData() {
  sep("Cleaning existing [Demo] records")

  // Order matters — delete children before parents
  await prisma.machineAssignment.deleteMany({ where: { companyId: COMPANY_ID, notes: { contains: TAG } } })
  await prisma.machineServiceEntry.deleteMany({ where: { companyId: COMPANY_ID, notes: { contains: TAG } } })
  await prisma.machineBreakdown.deleteMany({ where: { companyId: COMPANY_ID } })
  await prisma.machineContract.deleteMany({ where: { companyId: COMPANY_ID, machineNo: { startsWith: "DEMO-" } } })

  await prisma.maintenanceRecord.deleteMany({ where: { companyId: COMPANY_ID, title: { contains: TAG } } })
  await prisma.maintenanceTemplate.deleteMany({ where: { companyId: COMPANY_ID, name: { contains: TAG } } })

  await prisma.amcMachine.deleteMany({ where: { amc: { companyId: COMPANY_ID, contractNo: { startsWith: "DEMO-" } } } })
  await prisma.amc.deleteMany({ where: { companyId: COMPANY_ID, contractNo: { startsWith: "DEMO-" } } })

  await prisma.procurementItem.deleteMany({ where: { companyId: COMPANY_ID } })
  await prisma.procurement.deleteMany({ where: { companyId: COMPANY_ID, project: { name: { contains: TAG } } } })

  await prisma.stockOutItem.deleteMany({ where: { companyId: COMPANY_ID, stockOut: { project: { name: { contains: TAG } } } } })
  await prisma.stockOut.deleteMany({ where: { companyId: COMPANY_ID, project: { name: { contains: TAG } } } })

  await prisma.inventory.deleteMany({ where: { companyId: COMPANY_ID, inventoryItem: { name: { contains: TAG } } } })
  await prisma.purchaseOrderItem.deleteMany({ where: { purchaseOrder: { companyId: COMPANY_ID, orderNumber: { startsWith: "DEMO-" } } } })
  await prisma.purchaseOrder.deleteMany({ where: { companyId: COMPANY_ID, orderNumber: { startsWith: "DEMO-" } } })
  await prisma.inventoryItem.deleteMany({ where: { companyId: COMPANY_ID, name: { contains: TAG } } })
  await prisma.supplier.deleteMany({ where: { companyId: COMPANY_ID, name: { contains: TAG } } })

  await prisma.payment.deleteMany({ where: { companyId: COMPANY_ID, invoice: { invoiceNumber: { startsWith: "DEMO-" } } } })
  await prisma.invoiceItem.deleteMany({ where: { invoice: { companyId: COMPANY_ID, invoiceNumber: { startsWith: "DEMO-" } } } })
  await prisma.invoice.deleteMany({ where: { companyId: COMPANY_ID, invoiceNumber: { startsWith: "DEMO-" } } })

  await prisma.workSession.deleteMany({ where: { companyId: COMPANY_ID, notes: { contains: TAG } } })
  await prisma.workflowTask.deleteMany({ where: { companyId: COMPANY_ID, stage: { project: { name: { contains: TAG } } } } })
  await prisma.workflowStage.deleteMany({ where: { companyId: COMPANY_ID, project: { name: { contains: TAG } } } })

  await prisma.enquiry.deleteMany({ where: { companyId: COMPANY_ID, clientName: { contains: TAG } } })
  await prisma.project.deleteMany({ where: { companyId: COMPANY_ID, name: { contains: TAG } } })
  await prisma.client.deleteMany({ where: { companyId: COMPANY_ID, name: { contains: TAG } } })

  await prisma.salaryStructure.deleteMany({ where: { userId: USER_ID, companyId: COMPANY_ID } })
  await prisma.attendance.deleteMany({ where: { userId: USER_ID, companyId: COMPANY_ID } })
  await prisma.leaveBalance.deleteMany({ where: { userId: USER_ID, companyId: COMPANY_ID } })
  await prisma.leaveType.deleteMany({ where: { companyId: COMPANY_ID, name: { contains: TAG } } })
  await prisma.financialYear.deleteMany({ where: { companyId: COMPANY_ID, name: { contains: TAG } } })

  // Delete demo users (workers/technician/manager created by this seed)
  const demoEmails = ["demo.worker1@demo.com", "demo.worker2@demo.com", "demo.tech1@demo.com", "demo.manager@demo.com"]
  for (const email of demoEmails) {
    const u = await prisma.user.findFirst({ where: { email, companyId: COMPANY_ID } })
    if (u) {
      await prisma.salaryStructure.deleteMany({ where: { userId: u.id } })
      await prisma.attendance.deleteMany({ where: { userId: u.id } })
      await prisma.leaveBalance.deleteMany({ where: { userId: u.id } })
      await prisma.userNotificationSettings.deleteMany({ where: { userId: u.id } })
      await prisma.user.delete({ where: { id: u.id } })
    }
  }

  ok("Clean complete")
}

// ─── Seed functions ────────────────────────────────────────────────────────────

async function seedWorkers() {
  const workerPass = await bcrypt.hash("Admin@123", 12)
  const managerPass = await bcrypt.hash("Manager@123", 12)

  const defs = [
    { email: "demo.worker1@demo.com",  firstName: "Ravi",    lastName: "Sharma",  role: "worker",     phone: "9100000001", password: workerPass,  employeeId: "EMP-DEMO-001", designation: "HVAC Technician",     basic: 18000 },
    { email: "demo.worker2@demo.com",  firstName: "Sunil",   lastName: "Pawar",   role: "worker",     phone: "9100000002", password: workerPass,  employeeId: "EMP-DEMO-002", designation: "Field Engineer",      basic: 20000 },
    { email: "demo.tech1@demo.com",    firstName: "Priya",   lastName: "Kulkarni",role: "technician", phone: "9100000003", password: workerPass,  employeeId: "EMP-DEMO-003", designation: "Senior Technician",   basic: 25000 },
    { email: "demo.manager@demo.com",  firstName: "Arjun",   lastName: "Mehta",   role: "manager",    phone: "9100000004", password: managerPass, employeeId: "EMP-DEMO-004", designation: "Service Manager",     basic: 45000 },
  ]

  const users = []
  for (const def of defs) {
    // Skip if already exists
    const existing = await prisma.user.findFirst({ where: { email: def.email } })
    if (existing) {
      log(`User ${def.email} already exists — skipping`)
      users.push(existing)
      continue
    }

    const u = await prisma.user.create({
      data: {
        email: def.email,
        password: def.password,
        firstName: def.firstName,
        lastName: def.lastName,
        phone: def.phone,
        role: def.role,
        companyId: COMPANY_ID,
        isActive: true,
        employeeId: def.employeeId,
        designation: def.designation,
        dateOfJoining: d(-180),
        employeeStatus: "active",
      },
    })

    await prisma.userNotificationSettings.create({
      data: { userId: u.id, emailNotifications: true, smsNotifications: false, projectUpdates: true, invoiceReminders: false, maintenanceAlerts: true, systemUpdates: false, marketingEmails: false },
    })

    users.push(u)
  }

  ok(`Created/verified ${users.length} demo users`)
  log(`  Logins: demo.worker1@demo.com, demo.worker2@demo.com, demo.tech1@demo.com, demo.manager@demo.com`)
  log(`  Passwords: Admin@123 (workers/tech) | Manager@123 (manager)`)
  return users
}

async function seedClients() {
  const clients = await Promise.all([
    prisma.client.create({ data: { companyId: COMPANY_ID, createdByUserId: USER_ID, name: `${TAG} Sharma Technologies Pvt Ltd`, email: "sharma@demo.com", phone: "9876543210", companyName: "Sharma Tech", address: "Plot 12, MIDC, Pune" } }),
    prisma.client.create({ data: { companyId: COMPANY_ID, createdByUserId: USER_ID, name: `${TAG} Raj Builders`, email: "raj.builders@demo.com", phone: "9876543211", companyName: "Raj Builders Ltd", address: "Baner, Pune" } }),
    prisma.client.create({ data: { companyId: COMPANY_ID, createdByUserId: USER_ID, name: `${TAG} Sunrise Hospitality`, email: "sunrise@demo.com", phone: "9876543212", companyName: "Sunrise Hotels", address: "Koregaon Park, Pune" } }),
    prisma.client.create({ data: { companyId: COMPANY_ID, createdByUserId: USER_ID, name: `${TAG} Metro Mall Group`, email: "metro@demo.com", phone: "9876543213", companyName: "Metro Malls Pvt Ltd", address: "Hadapsar, Pune" } }),
    prisma.client.create({ data: { companyId: COMPANY_ID, createdByUserId: USER_ID, name: `${TAG} Green Valley Residences`, email: "greenvalley@demo.com", phone: "9876543214", companyName: "Green Valley", address: "Wakad, Pune" } }),
  ])
  ok(`Created ${clients.length} clients`)
  return clients
}

async function seedEnquiries(clients: { id: string; name: string }[]) {
  const ts = Date.now()
  const enquiries = await Promise.all([
    prisma.enquiry.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, enquiryNumber: `ENQ-DEMO-${ts}-1`, clientName: clients[0].name, clientEmail: "sharma@demo.com", clientPhone: "9876543210", projectType: "Commercial HVAC", projectDescription: "Central HVAC for 5000 sqft office", budget: 850000, priority: "high", status: "new", source: "referral" } }),
    prisma.enquiry.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, enquiryNumber: `ENQ-DEMO-${ts}-2`, clientName: clients[2].name, clientEmail: "sunrise@demo.com", clientPhone: "9876543212", projectType: "VRV System", projectDescription: "VRV system for hotel — 80 rooms", budget: 3200000, priority: "high", status: "in_progress", source: "website", followUpDate: d(7) } }),
    prisma.enquiry.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, enquiryNumber: `ENQ-DEMO-${ts}-3`, clientName: clients[1].name, clientEmail: "raj.builders@demo.com", clientPhone: "9876543211", projectType: "Duct Design", projectDescription: "Residential complex — 2 towers, 120 flats", budget: 1500000, priority: "medium", status: "quoted", source: "direct" } }),
  ])
  ok(`Created ${enquiries.length} enquiries`)
  return enquiries
}

async function seedProjects(clients: { id: string; name: string }[]) {
  const projects = await Promise.all([
    prisma.project.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, name: `${TAG} Sharma Tech HQ — HVAC`, clientName: clients[0].name, clientId: clients[0].id, clientEmail: "sharma@demo.com", clientPhone: "9876543210", status: "In Progress", priority: "high", budget: 850000, startDate: d(-30), endDate: d(60), projectType: "Commercial", hvacType: "Duct", locationAddress: "Plot 12, MIDC, Pune", latitude: 18.5204, longitude: 73.8567, locationRadius: 200 } }),
    prisma.project.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, name: `${TAG} Sunrise Hotel — VRV`, clientName: clients[2].name, clientId: clients[2].id, clientEmail: "sunrise@demo.com", clientPhone: "9876543212", status: "Planning", priority: "high", budget: 3200000, startDate: d(-10), endDate: d(90), projectType: "Hospitality", hvacType: "VRV", locationAddress: "Koregaon Park, Pune", latitude: 18.5362, longitude: 73.8943 } }),
    prisma.project.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, name: `${TAG} Metro Mall — Central AC`, clientName: clients[3].name, clientId: clients[3].id, clientEmail: "metro@demo.com", clientPhone: "9876543213", status: "Completed", priority: "medium", budget: 1200000, startDate: d(-90), endDate: d(-5), projectType: "Commercial", hvacType: "Duct", locationAddress: "Hadapsar, Pune" } }),
    prisma.project.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, name: `${TAG} Green Valley — Residential HVAC`, clientName: clients[4].name, clientId: clients[4].id, clientEmail: "greenvalley@demo.com", clientPhone: "9876543214", status: "Pending", priority: "low", budget: 600000, startDate: d(15), endDate: d(75), projectType: "Residential", hvacType: "Duct", locationAddress: "Wakad, Pune" } }),
  ])
  ok(`Created ${projects.length} projects`)
  return projects
}

async function seedWorkflowStages(projects: { id: string }[]) {
  const stageNames = ["Site Survey", "Duct Design", "Procurement", "Installation", "Testing & Commissioning"]
  const created: any[] = []
  for (const project of projects) {
    for (let i = 0; i < 3; i++) {
      const stage = await prisma.workflowStage.create({
        data: {
          companyId: COMPANY_ID,
          createdById: USER_ID,
          projectId: project.id,
          name: stageNames[i],
          title: stageNames[i],
          order: i + 1,
          status: i === 0 ? "completed" : i === 1 ? "in_progress" : "pending",
          estimatedDuration: (i + 1) * 5,
        },
      })
      created.push(stage)
      // Add 2 tasks per stage
      await prisma.workflowTask.createMany({
        data: [
          { companyId: COMPANY_ID, createdById: USER_ID, stageId: stage.id, name: `Task 1 — ${stageNames[i]}`, title: `Task 1 — ${stageNames[i]}`, status: i === 0 ? "completed" : "pending", priority: "medium", order: 1 },
          { companyId: COMPANY_ID, createdById: USER_ID, stageId: stage.id, name: `Task 2 — ${stageNames[i]}`, title: `Task 2 — ${stageNames[i]}`, status: "pending", priority: "low", order: 2 },
        ],
      })
    }
  }
  ok(`Created ${created.length} workflow stages (3 per project) + tasks`)
  return created
}

async function seedSuppliers() {
  const ts = Date.now()
  const suppliers = await Promise.all([
    prisma.supplier.create({ data: { companyId: COMPANY_ID, name: `${TAG} Daikin Distributor Pune`, email: `daikin.demo.${ts}@demo.com`, phone: "9800001111", contactPerson: "Amit Kulkarni", city: "Pune", state: "Maharashtra", category: "AC Systems", status: "active" } }),
    prisma.supplier.create({ data: { companyId: COMPANY_ID, name: `${TAG} GI Duct Works`, email: `giduct.demo.${ts}@demo.com`, phone: "9800002222", contactPerson: "Suresh Patil", city: "Pune", state: "Maharashtra", category: "Ductwork", status: "active" } }),
    prisma.supplier.create({ data: { companyId: COMPANY_ID, name: `${TAG} Insulation Hub`, email: `insulation.demo.${ts}@demo.com`, phone: "9800003333", contactPerson: "Priya Joshi", city: "Mumbai", state: "Maharashtra", category: "Insulation", status: "active" } }),
  ])
  ok(`Created ${suppliers.length} suppliers`)
  return suppliers
}

async function seedInventoryItems() {
  const ts = Date.now()
  const items = await Promise.all([
    // Serviceable
    prisma.inventoryItem.create({ data: { companyId: COMPANY_ID, name: `${TAG} Daikin 1.5T Split AC`, category: "AC Systems", unit: "Nos", sku: `DEMO-AC-01-${ts}`, brand: "Daikin", model: "FTKF50TV", minStock: 2, status: "active" } }),
    prisma.inventoryItem.create({ data: { companyId: COMPANY_ID, name: `${TAG} Mitsubishi 2T Cassette AC`, category: "AC Systems", unit: "Nos", sku: `DEMO-AC-02-${ts}`, brand: "Mitsubishi", model: "SRR20ZA-S", minStock: 1, status: "active" } }),
    prisma.inventoryItem.create({ data: { companyId: COMPANY_ID, name: `${TAG} AHU Unit 5000 CFM`, category: "Equipment", unit: "Nos", sku: `DEMO-AHU-01-${ts}`, brand: "Blue Star", model: "AHU-5K", minStock: 1, status: "active" } }),
    // Non-serviceable
    prisma.inventoryItem.create({ data: { companyId: COMPANY_ID, name: `${TAG} GI Duct 6" Round`, category: "Ductwork", unit: "RMT", sku: `DEMO-DUCT-01-${ts}`, brand: "Local", minStock: 50, status: "active" } }),
    prisma.inventoryItem.create({ data: { companyId: COMPANY_ID, name: `${TAG} Thermal Insulation Wrap`, category: "Insulation", unit: "SQM", sku: `DEMO-INS-01-${ts}`, brand: "Armaflex", minStock: 20, status: "active" } }),
    prisma.inventoryItem.create({ data: { companyId: COMPANY_ID, name: `${TAG} GI Sheet 26G`, category: "Ductwork", unit: "KG", sku: `DEMO-GI-01-${ts}`, brand: "SAIL", minStock: 100, status: "active" } }),
  ])
  ok(`Created ${items.length} inventory items`)
  return items
}

async function seedPurchaseOrders(
  suppliers: { id: string }[],
  items: { id: string }[],
) {
  const ts = Date.now()
  const orders = await Promise.all([
    prisma.purchaseOrder.create({
      data: {
        companyId: COMPANY_ID,
        createdBy: USER_ID,
        supplierId: suppliers[0].id,
        orderNumber: `DEMO-PO-${ts}-1`,
        status: "received",
        orderDate: d(-20),
        expectedDeliveryDate: d(-10),
        totalAmount: 85000,
        currency: "INR",
        notes: `${TAG} AC units procurement`,
        items: {
          create: [
            { itemId: items[0].id, quantity: 4, unitPrice: 18000, totalPrice: 72000 },
            { itemId: items[1].id, quantity: 1, unitPrice: 13000, totalPrice: 13000 },
          ],
        },
      },
    }),
    prisma.purchaseOrder.create({
      data: {
        companyId: COMPANY_ID,
        createdBy: USER_ID,
        supplierId: suppliers[1].id,
        orderNumber: `DEMO-PO-${ts}-2`,
        status: "approved",
        orderDate: d(-5),
        expectedDeliveryDate: d(5),
        totalAmount: 32000,
        currency: "INR",
        notes: `${TAG} Ductwork material`,
        items: {
          create: [
            { itemId: items[3].id, quantity: 200, unitPrice: 120, totalPrice: 24000 },
            { itemId: items[5].id, quantity: 400, unitPrice: 20, totalPrice: 8000 },
          ],
        },
      },
    }),
    prisma.purchaseOrder.create({
      data: {
        companyId: COMPANY_ID,
        createdBy: USER_ID,
        supplierId: suppliers[2].id,
        orderNumber: `DEMO-PO-${ts}-3`,
        status: "draft",
        orderDate: new Date(),
        expectedDeliveryDate: d(15),
        totalAmount: 15000,
        currency: "INR",
        notes: `${TAG} Insulation material`,
        items: {
          create: [
            { itemId: items[4].id, quantity: 150, unitPrice: 100, totalPrice: 15000 },
          ],
        },
      },
    }),
  ])
  ok(`Created ${orders.length} purchase orders with items`)
  return orders
}

async function seedInventoryStock(
  items: { id: string }[],
  suppliers: { id: string }[],
  orders: { id: string }[],
) {
  const stocks = await Promise.all([
    prisma.inventory.create({ data: { companyId: COMPANY_ID, inventoryItemId: items[0].id, supplierId: suppliers[0].id, poId: orders[0].id, quantity: 4, unitPrice: 18000 } }),
    prisma.inventory.create({ data: { companyId: COMPANY_ID, inventoryItemId: items[1].id, supplierId: suppliers[0].id, poId: orders[0].id, quantity: 1, unitPrice: 13000 } }),
    prisma.inventory.create({ data: { companyId: COMPANY_ID, inventoryItemId: items[2].id, supplierId: suppliers[0].id, quantity: 2, unitPrice: 45000 } }),
    prisma.inventory.create({ data: { companyId: COMPANY_ID, inventoryItemId: items[3].id, supplierId: suppliers[1].id, poId: orders[1].id, quantity: 200, unitPrice: 120 } }),
    prisma.inventory.create({ data: { companyId: COMPANY_ID, inventoryItemId: items[4].id, supplierId: suppliers[2].id, quantity: 150, unitPrice: 100 } }),
    prisma.inventory.create({ data: { companyId: COMPANY_ID, inventoryItemId: items[5].id, supplierId: suppliers[1].id, poId: orders[1].id, quantity: 400, unitPrice: 20 } }),
  ])
  ok(`Created ${stocks.length} inventory stock entries`)
  return stocks
}

async function seedStockOuts(
  projects: { id: string }[],
  clients: { id: string }[],
  stocks: { id: string }[],
) {
  const stockOut1 = await prisma.stockOut.create({
    data: {
      companyId: COMPANY_ID,
      issuedById: USER_ID,
      stockOutType: "PROJECT",
      projectId: projects[0].id,
      issuedAt: d(-15),
      items: {
        create: [
          { companyId: COMPANY_ID, inventoryId: stocks[0].id, quantity: 2, serialNumber: "DEMO-SN-001", remarks: `${TAG} Installed at floor 1` },
          { companyId: COMPANY_ID, inventoryId: stocks[3].id, quantity: 50, serialNumber: "DEMO-DUCT-001", remarks: `${TAG} Main duct run` },
        ],
      },
    },
  })

  const stockOut2 = await prisma.stockOut.create({
    data: {
      companyId: COMPANY_ID,
      issuedById: USER_ID,
      stockOutType: "PROJECT",
      projectId: projects[2].id,
      issuedAt: d(-60),
      items: {
        create: [
          { companyId: COMPANY_ID, inventoryId: stocks[1].id, quantity: 1, serialNumber: "DEMO-SN-002", remarks: `${TAG} Lobby AC unit` },
          { companyId: COMPANY_ID, inventoryId: stocks[5].id, quantity: 200, serialNumber: "DEMO-GI-001", remarks: `${TAG} GI sheet for fabrication` },
        ],
      },
    },
  })

  const stockOut3 = await prisma.stockOut.create({
    data: {
      companyId: COMPANY_ID,
      issuedById: USER_ID,
      stockOutType: "INDIVIDUAL",
      clientId: clients[3].id,
      issuedAt: d(-45),
      items: {
        create: [
          { companyId: COMPANY_ID, inventoryId: stocks[2].id, quantity: 1, serialNumber: "DEMO-AHU-001", remarks: `${TAG} AHU for mall food court` },
          { companyId: COMPANY_ID, inventoryId: stocks[4].id, quantity: 80, serialNumber: "DEMO-INS-001", remarks: `${TAG} Insulation for AHU` },
        ],
      },
    },
  })

  ok(`Created 3 stock-out records with items`)
  return [stockOut1, stockOut2, stockOut3]
}

async function seedMaintenanceTemplates() {
  const templates = await Promise.all([
    prisma.maintenanceTemplate.create({ data: { companyId: COMPANY_ID, createdBy: USER_ID, name: `${TAG} Monthly AC Service`, description: "Monthly preventive maintenance for split AC units", frequency: "monthly", estimatedDuration: 90, priority: "medium", type: "preventive", serviceType: "amc", category: "AC Systems" } }),
    prisma.maintenanceTemplate.create({ data: { companyId: COMPANY_ID, createdBy: USER_ID, name: `${TAG} Quarterly AHU Inspection`, description: "Quarterly inspection and cleaning of AHU units", frequency: "quarterly", estimatedDuration: 180, priority: "high", type: "inspection", serviceType: "paid", category: "Equipment" } }),
    prisma.maintenanceTemplate.create({ data: { companyId: COMPANY_ID, createdBy: USER_ID, name: `${TAG} Annual System Overhaul`, description: "Full annual overhaul of HVAC systems", frequency: "yearly", estimatedDuration: 480, priority: "high", type: "preventive", serviceType: "paid", category: "AC Systems" } }),
  ])
  ok(`Created ${templates.length} maintenance templates`)
  return templates
}

async function seedMaintenanceRecords(
  projects: { id: string }[],
  templates: { id: string }[],
  items: { id: string }[],
) {
  const records = await Promise.all([
    // Scheduled — upcoming
    prisma.maintenanceRecord.create({ data: { companyId: COMPANY_ID, createdBy: USER_ID, assignedTo: USER_ID, title: `${TAG} Monthly AC Service — Sharma Tech`, equipmentName: "Daikin 1.5T Split AC", equipmentLocation: "Floor 1", type: "preventive", status: "scheduled", priority: "medium", scheduledDate: d(3), estimatedDuration: 90, projectId: projects[0].id, inventoryItemId: items[0].id, maintenanceTemplateId: templates[0].id } }),
    // In progress — clocked in today
    prisma.maintenanceRecord.create({ data: { companyId: COMPANY_ID, createdBy: USER_ID, assignedTo: USER_ID, title: `${TAG} AHU Quarterly Inspection — Sunrise Hotel`, equipmentName: "AHU Unit 5000 CFM", equipmentLocation: "Rooftop", type: "inspection", status: "in_progress", priority: "high", scheduledDate: new Date(), estimatedDuration: 180, startDate: new Date(), checkInTime: new Date(), projectId: projects[1].id, inventoryItemId: items[2].id, maintenanceTemplateId: templates[1].id } }),
    // Completed
    prisma.maintenanceRecord.create({ data: { companyId: COMPANY_ID, createdBy: USER_ID, assignedTo: USER_ID, title: `${TAG} Annual Overhaul — Metro Mall`, equipmentName: "Central AC System", equipmentLocation: "Basement", type: "preventive", status: "completed", priority: "high", scheduledDate: d(-60), estimatedDuration: 480, actualDuration: 450, startDate: d(-60), completedDate: d(-59), cost: 15000, notes: "All filters replaced, compressor cleaned", completionNotes: "System running at optimal efficiency", projectId: projects[2].id } }),
    // Overdue
    prisma.maintenanceRecord.create({ data: { companyId: COMPANY_ID, createdBy: USER_ID, assignedTo: USER_ID, title: `${TAG} Monthly AC Service — Green Valley`, equipmentName: "Mitsubishi 2T Cassette AC", equipmentLocation: "Living Room Block A", type: "preventive", status: "scheduled", priority: "high", scheduledDate: d(-7), estimatedDuration: 90, projectId: projects[3].id, inventoryItemId: items[1].id, maintenanceTemplateId: templates[0].id } }),
    // Corrective / emergency
    prisma.maintenanceRecord.create({ data: { companyId: COMPANY_ID, createdBy: USER_ID, assignedTo: USER_ID, title: `${TAG} Cooling Failure — Sharma Tech Floor 2`, equipmentName: "Daikin 1.5T Split AC", equipmentLocation: "Floor 2", type: "corrective", status: "scheduled", priority: "critical", scheduledDate: d(1), estimatedDuration: 120, projectId: projects[0].id, inventoryItemId: items[0].id } }),
  ])
  ok(`Created ${records.length} maintenance records`)
  return records
}

async function seedMachineContracts(clients: { id: string; name: string }[]) {
  const contracts = await Promise.all([
    prisma.machineContract.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, machineNo: "DEMO-MC-001", machineName: `${TAG} Daikin 1.5T Split — Sharma Office`, machineType: "Split AC", clientId: clients[0].id, clientName: clients[0].name, clientPhone: "9876543210", serialNumber: "DKN-2024-001", installationDate: d(-180), warrantyEndDate: d(185), freeMonths: 12, freeServiceCount: 4, alertDays: 7, source: "Individual Client", location: "Sharma Technologies, Floor 1", status: "active", notes: `${TAG} Under free service warranty` } }),
    prisma.machineContract.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, machineNo: "DEMO-MC-002", machineName: `${TAG} Mitsubishi 2T Cassette — Sunrise Hotel`, machineType: "Cassette AC", clientId: clients[2].id, clientName: clients[2].name, clientPhone: "9876543212", serialNumber: "MHI-2023-007", installationDate: d(-365), warrantyEndDate: d(-5), freeMonths: 12, freeServiceCount: 4, alertDays: 14, source: "Individual Client", location: "Sunrise Hotel, Lobby", status: "active", notes: `${TAG} Warranty expired — switch to paid` } }),
    prisma.machineContract.create({ data: { companyId: COMPANY_ID, createdById: USER_ID, machineNo: "DEMO-MC-003", machineName: `${TAG} AHU 5000 CFM — Metro Mall Food Court`, machineType: "AHU", clientId: clients[3].id, clientName: clients[3].name, clientPhone: "9876543213", serialNumber: "AHU-BS-2022-01", installationDate: d(-540), warrantyEndDate: d(-175), freeMonths: 12, freeServiceCount: 4, alertDays: 30, source: "Individual Client", location: "Metro Mall, Basement", status: "active", notes: `${TAG} Paid service contract` } }),
  ])
  ok(`Created ${contracts.length} machine contracts`)
  return contracts
}

async function seedMachineAssignments(contracts: { id: string }[], workerIds: string[]) {
  const techId = workerIds[0] || USER_ID
  const assignments = await Promise.all([
    prisma.machineAssignment.create({ data: { companyId: COMPANY_ID, machineContractId: contracts[0].id, technicianId: techId, assignedById: USER_ID, scheduledDate: d(2), priority: "Normal", purpose: "Free service #1 — filter clean + gas check", status: "pending", notes: `${TAG} Routine free service` } }),
    prisma.machineAssignment.create({ data: { companyId: COMPANY_ID, machineContractId: contracts[1].id, technicianId: techId, assignedById: USER_ID, scheduledDate: new Date(), visitDate: new Date(), checkInTime: new Date(), priority: "High", purpose: "Paid service — cooling issue reported", status: "in_progress", notes: `${TAG} Customer reported insufficient cooling` } }),
    prisma.machineAssignment.create({ data: { companyId: COMPANY_ID, machineContractId: contracts[2].id, technicianId: USER_ID, assignedById: USER_ID, scheduledDate: d(-30), visitDate: d(-30), checkInTime: d(-30), completedAt: d(-29), priority: "Normal", purpose: "Annual maintenance", status: "done", actualDuration: 240, notes: `${TAG} Completed — filters replaced, belts checked` } }),
  ])
  ok(`Created ${assignments.length} machine assignments`)
  return assignments
}

async function seedAmc(
  clients: { id: string }[],
  projects: { id: string }[],
  items: { id: string }[],
) {
  const amc1 = await prisma.amc.create({
    data: {
      companyId: COMPANY_ID,
      clientId: clients[0].id,
      projectId: projects[0].id,
      contractNo: `DEMO-AMC-001`,
      description: `${TAG} Annual Maintenance Contract — Sharma Technologies`,
      amount: 48000,
      amcType: "Comprehensive",
      status: "active",
      startDate: d(-90),
      endDate: d(275),
      contactPerson: "Ramesh Sharma",
      contactPhone: "9876543210",
      siteAddress: "Plot 12, MIDC, Pune",
      q1StartDate: d(-90), q1EndDate: d(-1),
      q1ServicingDate: d(-45), q1Billing: "12000", q1Status: "done", q1CompletedAt: d(-45),
      q2StartDate: d(0), q2EndDate: d(89),
      q2ServicingDate: d(30), q2Billing: "12000", q2Status: "pending",
      q2AssignedTo: USER_ID,
      q3StartDate: d(90), q3EndDate: d(179),
      q3ServicingDate: d(120), q3Billing: "12000", q3Status: "pending",
      q4StartDate: d(180), q4EndDate: d(275),
      q4ServicingDate: d(210), q4Billing: "12000", q4Status: "pending",
      machines: {
        create: [
          { inventoryItemId: items[0].id, serialNumber: "DKN-2024-001", notes: `${TAG} Floor 1 unit` },
          { inventoryItemId: items[0].id, serialNumber: "DKN-2024-002", notes: `${TAG} Floor 2 unit` },
        ],
      },
    },
  })

  const amc2 = await prisma.amc.create({
    data: {
      companyId: COMPANY_ID,
      clientId: clients[3].id,
      contractNo: `DEMO-AMC-002`,
      description: `${TAG} Annual Maintenance Contract — Metro Mall`,
      amount: 120000,
      amcType: "Non-Comprehensive",
      status: "active",
      startDate: d(-180),
      endDate: d(185),
      contactPerson: "Deepak Mehta",
      contactPhone: "9876543213",
      siteAddress: "Hadapsar, Pune",
      q1StartDate: d(-180), q1EndDate: d(-91),
      q1ServicingDate: d(-135), q1Billing: "30000", q1Status: "done", q1CompletedAt: d(-135),
      q2StartDate: d(-90), q2EndDate: d(-1),
      q2ServicingDate: d(-45), q2Billing: "30000", q2Status: "done", q2CompletedAt: d(-45),
      q3StartDate: d(0), q3EndDate: d(89),
      q3ServicingDate: d(30), q3Billing: "30000", q3Status: "pending",
      q3AssignedTo: USER_ID,
      q4StartDate: d(90), q4EndDate: d(185),
      q4ServicingDate: d(120), q4Billing: "30000", q4Status: "pending",
      machines: {
        create: [
          { inventoryItemId: items[2].id, serialNumber: "AHU-BS-2022-01", notes: `${TAG} Food court AHU` },
          { inventoryItemId: items[1].id, serialNumber: "MHI-MALL-001", notes: `${TAG} Mall entrance cassette` },
        ],
      },
    },
  })

  ok(`Created 2 AMC contracts with machines and quarters`)
  return [amc1, amc2]
}

async function seedInvoices(projects: { id: string }[], amcs: { id: string }[]) {
  const ts = Date.now()
  const inv1 = await prisma.invoice.create({
    data: {
      companyId: COMPANY_ID, createdBy: USER_ID,
      invoiceNumber: `DEMO-INV-${ts}-1`,
      invoiceType: "PROJECT", projectId: projects[0].id,
      status: "sent",
      clientName: "Sharma Technologies Pvt Ltd",
      clientEmail: "sharma@demo.com", clientPhone: "9876543210",
      issueDate: d(-20), dueDate: d(10),
      subtotal: 425000, tax: 76500, total: 501500,
      notes: `${TAG} First progress invoice — 50% completion`,
      items: { create: [{ description: "HVAC Installation — 50% progress", quantity: 1, unitPrice: 425000, total: 425000 }] },
    },
  })

  const inv2 = await prisma.invoice.create({
    data: {
      companyId: COMPANY_ID, createdBy: USER_ID,
      invoiceNumber: `DEMO-INV-${ts}-2`,
      invoiceType: "PROJECT", projectId: projects[2].id,
      status: "paid",
      clientName: "Metro Mall Group",
      clientEmail: "metro@demo.com", clientPhone: "9876543213",
      issueDate: d(-70), dueDate: d(-40),
      subtotal: 1200000, tax: 216000, total: 1416000,
      notes: `${TAG} Final invoice — project completed`,
      items: {
        create: [
          { description: "Central AC Installation — Complete", quantity: 1, unitPrice: 900000, total: 900000 },
          { description: "Ductwork & Commissioning", quantity: 1, unitPrice: 300000, total: 300000 },
        ],
      },
    },
  })

  const inv3 = await prisma.invoice.create({
    data: {
      companyId: COMPANY_ID, createdBy: USER_ID,
      invoiceNumber: `DEMO-INV-${ts}-3`,
      invoiceType: "AMC", amcId: amcs[0].id,
      status: "draft",
      clientName: "Sharma Technologies Pvt Ltd",
      clientEmail: "sharma@demo.com", clientPhone: "9876543210",
      issueDate: new Date(), dueDate: d(30),
      subtotal: 12000, tax: 2160, total: 14160,
      notes: `${TAG} Q2 AMC service invoice — Auto-generated`,
      items: { create: [{ description: "AMC Q2 Service — DEMO-AMC-001", quantity: 1, unitPrice: 12000, total: 12000 }] },
    },
  })

  const inv4 = await prisma.invoice.create({
    data: {
      companyId: COMPANY_ID, createdBy: USER_ID,
      invoiceNumber: `DEMO-INV-${ts}-4`,
      invoiceType: "AMC", amcId: amcs[1].id,
      status: "overdue",
      clientName: "Metro Mall Group",
      clientEmail: "metro@demo.com", clientPhone: "9876543213",
      issueDate: d(-60), dueDate: d(-30),
      subtotal: 30000, tax: 5400, total: 35400,
      notes: `${TAG} Q2 AMC service invoice — overdue`,
      items: { create: [{ description: "AMC Q2 Service — DEMO-AMC-002", quantity: 1, unitPrice: 30000, total: 30000 }] },
    },
  })

  // Record payment for inv2
  await prisma.payment.create({ data: { companyId: COMPANY_ID, invoiceId: inv2.id, amountReceived: 1416000, paymentDate: d(-35), paymentMethod: "bank_transfer", referenceNo: "TXN-DEMO-001", notes: `${TAG} Full payment received` } })
  // Partial payment for inv1
  await prisma.payment.create({ data: { companyId: COMPANY_ID, invoiceId: inv1.id, amountReceived: 250000, paymentDate: d(-10), paymentMethod: "cheque", referenceNo: "CHQ-DEMO-001", notes: `${TAG} Advance payment` } })

  ok(`Created 4 invoices with items + 2 payments`)
  return [inv1, inv2, inv3, inv4]
}

async function seedFinancialYear() {
  const fy = await prisma.financialYear.upsert({
    where: { companyId_name: { companyId: COMPANY_ID, name: `${TAG} FY 2025-26` } },
    update: {},
    create: { companyId: COMPANY_ID, name: `${TAG} FY 2025-26`, startDate: new Date("2025-04-01"), endDate: new Date("2026-03-31"), isActive: true },
  })
  ok(`Created/upserted financial year: ${fy.name}`)
  return fy
}

async function seedLeaveTypes() {
  const leaveTypes = await Promise.all([
    prisma.leaveType.create({ data: { companyId: COMPANY_ID, name: `${TAG} Casual Leave`, code: "CL-DEMO", maxDays: 12, carryForward: false, isActive: true } }),
    prisma.leaveType.create({ data: { companyId: COMPANY_ID, name: `${TAG} Sick Leave`, code: "SL-DEMO", maxDays: 7, carryForward: false, isActive: true } }),
    prisma.leaveType.create({ data: { companyId: COMPANY_ID, name: `${TAG} Earned Leave`, code: "EL-DEMO", maxDays: 15, carryForward: true, isActive: true } }),
    prisma.leaveType.create({ data: { companyId: COMPANY_ID, name: `${TAG} Compensatory Off`, code: "COMP-DEMO", maxDays: 5, carryForward: false, isActive: true } }),
  ])

  // Create leave balances for the user
  const year = new Date().getFullYear()
  await Promise.all(leaveTypes.map(lt =>
    prisma.leaveBalance.create({
      data: { userId: USER_ID, companyId: COMPANY_ID, leaveTypeId: lt.id, year, totalDays: lt.maxDays ?? 10, usedDays: 0, remainingDays: lt.maxDays ?? 10 },
    })
  ))

  ok(`Created ${leaveTypes.length} leave types + balances for you`)
  return leaveTypes
}

async function seedAttendance(extraUsers: { id: string }[] = []) {
  const allUserIds = [USER_ID, ...extraUsers.map(u => u.id)]
  let total = 0
  for (const uid of allUserIds) {
    for (let i = 6; i >= 0; i--) {
      const day = d(-i)
      // Build local YYYY-MM-DD — avoids UTC timezone shift on IST machines
      const yr = day.getFullYear()
      const mo = String(day.getMonth() + 1).padStart(2, "0")
      const dy = String(day.getDate()).padStart(2, "0")
      const localDate: string = `${yr}-${mo}-${dy}`
      const checkIn = new Date(day); checkIn.setHours(9, 10 + (i * 3 % 20), 0, 0)
      const checkOut = new Date(day); checkOut.setHours(18, 20 + (i * 5 % 30), 0, 0)
      try {
        await prisma.attendance.create({
          data: {
            id: `${uid}_${localDate}`,
            userId: uid,
            companyId: COMPANY_ID,
            date: localDate,
            checkIn,
            checkOut,
            status: i === 3 ? "late" : "present",
            workHours: 9.0,
            totalMinutes: 540,
            approvalStatus: "auto",
          },
        } as any)
        total++
      } catch {
        // Skip duplicate (e.g. re-run without --clean)
      }
    }
  }
  ok(`Created ${total} attendance records (last 7 days × ${allUserIds.length} users)`)
}

async function seedSalaryStructure(extraUsers: { id: string; role: string }[] = []) {
  const basicsMap: Record<string, number> = { worker: 18000, technician: 25000, manager: 45000 }
  const allUsers = [
    { id: USER_ID, role: "admin", basic: 50000 },
    ...extraUsers.map(u => ({ id: u.id, role: u.role, basic: basicsMap[u.role] ?? 25000 })),
  ]
  for (const u of allUsers) {
    const hra = Math.round(u.basic * 0.4)
    await prisma.salaryStructure.create({
      data: {
        userId: u.id,
        companyId: COMPANY_ID,
        basic: u.basic,
        hra,
        conveyance: 1600,
        medical: 1250,
        bonus: Math.round(u.basic * 0.05),
        pfDeduction: Math.round(u.basic * 0.12),
        esiDeduction: Math.round(u.basic * 0.0175),
        tdsDeduction: u.basic > 30000 ? 2000 : 0,
        effectiveFrom: new Date("2025-04-01"),
        isActive: true,
      },
    })
  }
  ok(`Created ${allUsers.length} salary structures`)
}

async function seedProcurements(
  projects: { id: string }[],
  stages: { id: string; projectId: string; name: string }[],
  items: { id: string }[],
) {
  // Find Procurement stages for first two projects
  const procStages = stages.filter(s => s.name === "Procurement").slice(0, 2)
  if (procStages.length === 0) {
    warn("No Procurement stages found — skipping procurement seed")
    return []
  }

  const procurements = []
  for (let i = 0; i < Math.min(2, procStages.length); i++) {
    const stage = procStages[i]
    const proc = await prisma.procurement.create({
      data: {
        companyId: COMPANY_ID,
        createdById: USER_ID,
        projectId: stage.projectId,
        stageId: stage.id,
        status: i === 0 ? "in_progress" : "pending",
        items: {
          create: [
            { companyId: COMPANY_ID, inventoryItemId: items[0].id, itemCategory: "AC Systems", itemName: items[0].id, requiredQuantity: 4, availableQuantity: 4, unit: "Nos", status: i === 0 ? "available" : "pending" },
            { companyId: COMPANY_ID, inventoryItemId: items[3].id, itemCategory: "Ductwork", itemName: items[3].id, requiredQuantity: 100, availableQuantity: 100, unit: "RMT", status: i === 0 ? "available" : "pending" },
          ],
        },
      },
    })
    procurements.push(proc)
  }
  ok(`Created ${procurements.length} procurements with items`)
  return procurements
}

async function seedWorkSessions(
  projects: { id: string }[],
  workers: { id: string }[],
) {
  const allWorkers = [{ id: USER_ID }, ...workers]
  let total = 0

  // Create 3-5 sessions per project across the last 30 days
  const sessionDefs = [
    { daysAgo: 25, hours: 3.5, workType: "installation",   notes: `${TAG} Duct installation — phase 1` },
    { daysAgo: 20, hours: 5.0, workType: "installation",   notes: `${TAG} Duct installation — phase 2` },
    { daysAgo: 15, hours: 2.0, workType: "inspection",     notes: `${TAG} Site inspection` },
    { daysAgo: 10, hours: 4.5, workType: "maintenance",    notes: `${TAG} Pre-commissioning checks` },
    { daysAgo:  5, hours: 3.0, workType: "commissioning",  notes: `${TAG} Commissioning & testing` },
  ]

  for (let pi = 0; pi < Math.min(3, projects.length); pi++) {
    const project = projects[pi]
    // Rotate workers across sessions
    for (let si = 0; si < sessionDefs.length; si++) {
      const def = sessionDefs[si]
      const worker = allWorkers[si % allWorkers.length]
      const checkInTime = new Date(d(-def.daysAgo))
      checkInTime.setHours(9, 0, 0, 0)
      const checkOutTime = new Date(checkInTime)
      checkOutTime.setTime(checkInTime.getTime() + def.hours * 60 * 60 * 1000)
      const durationMins = Math.round(def.hours * 60)

      await prisma.workSession.create({
        data: {
          companyId: COMPANY_ID,
          projectId: project.id,
          workerId: worker.id,
          checkInTime,
          checkOutTime,
          duration: durationMins,
          workType: def.workType,
          status: "completed",
          notes: def.notes,
          workCompleted: `${def.notes} — completed`,
        },
      })
      total++
    }
  }

  ok(`Created ${total} work sessions across ${Math.min(3, projects.length)} projects`)
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n${"═".repeat(60)}`)
  console.log(`  MyDuctArchitect Full Seed`)
  console.log(`${"═".repeat(60)}`)

  // Validate config
  if (USER_ID === "REPLACE_WITH_YOUR_USER_ID" || COMPANY_ID === "REPLACE_WITH_YOUR_COMPANY_ID") {
    err("You must set USER_ID and COMPANY_ID at the top of the seed file before running.")
    process.exit(1)
  }

  if (isDryRun) {
    printPreview()
    return
  }

  // Verify user exists and belongs to company
  sep("Validating user + company")
  const user = await prisma.user.findFirst({ where: { id: USER_ID, companyId: COMPANY_ID } })
  if (!user) {
    err(`User ${USER_ID} not found or does not belong to company ${COMPANY_ID}`)
    process.exit(1)
  }
  ok(`User verified: ${user.firstName} ${user.lastName} (${user.email}) — ${user.role}`)

  // Clean if requested
  if (doClean) await cleanDemoData()

  // ─── Run all seed functions ────────────────────────────────────────────────
  sep("Seeding data")

  // Seed workers first — used for assignments and HRMS data
  const seededWorkers = await seedWorkers()
  const workerIds = seededWorkers.map(w => w.id)

  const clients = await seedClients()
  const _enquiries = await seedEnquiries(clients)
  const projects = await seedProjects(clients)
  const stages = await seedWorkflowStages(projects)
  const stagesWithMeta = stages.map(s => ({ ...s, projectId: projects.find(p => (s as any).projectId === p.id)?.id ?? (s as any).projectId }))
  const suppliers = await seedSuppliers()
  const invItems = await seedInventoryItems()
  const orders = await seedPurchaseOrders(suppliers, invItems)
  const stocks = await seedInventoryStock(invItems, suppliers, orders)
  await seedStockOuts(projects, clients, stocks)
  const templates = await seedMaintenanceTemplates()
  await seedMaintenanceRecords(projects, templates, invItems)
  await seedWorkSessions(projects, seededWorkers)
  const contracts = await seedMachineContracts(clients)
  await seedMachineAssignments(contracts, workerIds)
  const amcs = await seedAmc(clients, projects, invItems)
  await seedInvoices(projects, amcs)
  await seedFinancialYear()
  const leaveTypes = await seedLeaveTypes()
  // Create leave balances for all seeded workers too
  const year = new Date().getFullYear()
  for (const w of seededWorkers) {
    for (const lt of leaveTypes) {
      await prisma.leaveBalance.create({ data: { userId: w.id, companyId: COMPANY_ID, leaveTypeId: lt.id, year, totalDays: lt.maxDays ?? 10, usedDays: 0, remainingDays: lt.maxDays ?? 10 } }).catch(() => {})
    }
  }
  ok(`Created leave balances for ${seededWorkers.length} workers`)
  await seedAttendance(seededWorkers)
  await seedSalaryStructure(seededWorkers.map(w => ({ id: w.id, role: (w as any).role ?? "worker" })))
  await seedProcurements(projects, stagesWithMeta as any, invItems)

  // ─── Summary ──────────────────────────────────────────────────────────────
  sep("Done! 🎉")
  console.log(`
  All demo data has been created successfully.

  Quick links (adjust base URL as needed):
    /clients                        — View all clients
    /enquiries                      — View enquiries
    /projects                       — View all projects
    /inventory                      — View inventory items
    /purchase-orders                — View purchase orders
    /stockout                       — View stock-out records
    /maintenance                    — View maintenance records
    /maintenance/amc                — View AMC contracts
    /maintenance/service-calls      — View machine assignments
    /invoices                       — View invoices
    /hrms/attendance                — View attendance
    /hrms/salary                    — View salary structures
    /accounting                     — View financial year

  Tag: All demo records are prefixed with "${TAG}" for easy identification.
  To remove them: npm run db:seed:full -- --clean
  (without --now to just preview what will be deleted)
`)
}

main()
  .catch(e => {
    err(`Seed failed: ${e.message}`)
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

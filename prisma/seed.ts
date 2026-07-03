import bcrypt from "bcryptjs"
import { prisma } from "../lib/db"

async function createUser(data: {
  email: string
  password: string
  firstName: string
  lastName: string
  phone: string
  role: "super_admin" | "admin" | "user" | "manager" | "technician" | "worker"
  companyId: string
}) {
  const hashedPassword = await bcrypt.hash(data.password, 12)
  const user = await prisma.user.create({
    data: {
      email: data.email,
      password: hashedPassword,
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
      role: data.role,
      companyId: data.companyId,
      lastLogin: new Date(),
    },
  })

  // Create user notification settings
  await prisma.userNotificationSettings.create({
    data: {
      userId: user.id,
      emailNotifications: true,
      smsNotifications: false,
      projectUpdates: true,
      invoiceReminders: true,
      maintenanceAlerts: true,
      systemUpdates: data.role === "super_admin",
      marketingEmails: false,
    },
  })

  // Create user security settings
  await prisma.userSecuritySettings.create({
    data: {
      userId: user.id,
      twoFactorEnabled: data.role === "super_admin",
      sessionTimeout: 30,
      loginAlerts: true,
    },
  })

  return user
}

async function main() {
  console.log("🌱 Seeding database...")

  // Clear existing data
  console.log("🧹 Cleaning up existing data...")
  await prisma.userActivityLog.deleteMany()
  await prisma.activityLog.deleteMany()
  await prisma.workflowTask.deleteMany()
  await prisma.workflowStage.deleteMany()
  await prisma.workLog.deleteMany()
  await prisma.task.deleteMany()
  await prisma.receivingItem.deleteMany()
  await prisma.receiving.deleteMany()
  await prisma.purchaseOrderItem.deleteMany()
  await prisma.purchaseOrder.deleteMany()
  await prisma.invoiceItem.deleteMany()
  await prisma.invoice.deleteMany()
  await prisma.ductCalculation.deleteMany()
  await prisma.hvacCalculation.deleteMany()
  await prisma.ductProject.deleteMany()
  await prisma.inventoryItem.deleteMany()
  await prisma.supplier.deleteMany()
  await prisma.project.deleteMany()
  await prisma.notification.deleteMany()
  await prisma.passwordResetToken.deleteMany()
  await prisma.userSecuritySettings.deleteMany()
  await prisma.userNotificationSettings.deleteMany()
  await prisma.user.deleteMany()
  await prisma.company.deleteMany()
  await prisma.feature.deleteMany()
  await prisma.systemSetting.deleteMany()
  await prisma.subscriptionPlan.deleteMany()

  // Create System Features
  console.log("🔧 Creating system features...")
  await Promise.all([
    prisma.feature.create({
      data: {
        name: "Project Management",
        description: "Create and manage HVAC projects",
        category: "Core",
        enabled: true,
        starterEnabled: true,
        professionalEnabled: true,
        enterpriseEnabled: true,
        starterLimit: "5 projects",
        professionalLimit: "50 projects",
        enterpriseLimit: "Unlimited",
      } as any,
    }),
    prisma.feature.create({
      data: {
        name: "HVAC Calculations",
        description: "Advanced HVAC load calculations",
        category: "Calculations",
        enabled: true,
        starterEnabled: false,
        professionalEnabled: true,
        enterpriseEnabled: true,
        starterLimit: "0",
        professionalLimit: "100 calculations/month",
        enterpriseLimit: "Unlimited",
      } as any,
    }),
    prisma.feature.create({
      data: {
        name: "Inventory Management",
        description: "Track and manage inventory items",
        category: "Operations",
        enabled: true,
        starterEnabled: false,
        professionalEnabled: true,
        enterpriseEnabled: true,
        starterLimit: "0 items",
        professionalLimit: "1000 items",
        enterpriseLimit: "Unlimited",
      } as any,
    }),
    prisma.feature.create({
      data: {
        name: "Invoice Generation",
        description: "Create and manage invoices",
        category: "Billing",
        enabled: true,
        starterEnabled: true,
        professionalEnabled: true,
        enterpriseEnabled: true,
        starterLimit: "10 invoices/month",
        professionalLimit: "100 invoices/month",
        enterpriseLimit: "Unlimited",
      } as any,
    }),
  ])

  // Create System Settings
  console.log("⚙️ Creating system settings...")
  await Promise.all([
    prisma.systemSetting.create({
      data: { key: "app_name", value: "Duct Architect" },
    }),
    prisma.systemSetting.create({
      data: { key: "app_version", value: "1.0.0" },
    }),
    prisma.systemSetting.create({
      data: { key: "maintenance_mode", value: "false" },
    }),
    prisma.systemSetting.create({
      data: { key: "max_file_upload_size", value: "10485760" },
    }),
  ])

  // Create Subscription Plans
  console.log("💳 Creating subscription plans...")
  const subscriptionPlans = await Promise.all([
    prisma.subscriptionPlan.create({
      data: {
        name: "free_trial",
        displayName: "Free Trial",
        description: "Try our platform with limited features for 30 days",
        features: JSON.stringify([
          "1 project",
          "Basic project management",
          "Customer management",
          "Email support",
          "Basic reporting"
        ]),
        limitations: JSON.stringify([
          "Limited to 1 project",
          "No HVAC calculations",
          "No inventory management",
          "Email support only",
          "30-day trial period"
        ]),
        monthlyPrice: 0.00,
        yearlyPrice: 0.00,
        yearlyDiscount: 0,
        currency: "USD",
        isActive: true,
        isPopular: false,
        sortOrder: 0,
        maxUsers: 1,
        maxProjects: 1,
        storageLimit: "100 MB",
        supportLevel: "email",
        customFeatures: JSON.stringify({
          trialPeriod: "30 days",
          upgradePrompt: true
        })
      }
    }),

    prisma.subscriptionPlan.create({
      data: {
        name: "free",
        displayName: "Free",
        description: "Perfect for small HVAC contractors getting started",
        features: JSON.stringify([
          "Up to 3 projects",
          "Basic heat load calculator",
          "Simple project management",
          "Basic inventory tracking",
          "Email support",
          "1 user account"
        ]),
        limitations: JSON.stringify([
          "No worker tracking",
          "No advanced reports",
          "Limited storage (1GB)"
        ]),
        monthlyPrice: 0.00,
        yearlyPrice: 0.00,
        yearlyDiscount: 0,
        currency: "INR",
        isActive: true,
        isPopular: false,
        sortOrder: 1,
        maxUsers: 1,
        maxProjects: 3,
        storageLimit: "1 GB",
        supportLevel: "email",
        customFeatures: JSON.stringify({
          workflowTemplates: "basic",
          mobileApp: false
        })
      }
    }),

    prisma.subscriptionPlan.create({
      data: {
        name: "professional",
        displayName: "Professional",
        description: "Ideal for growing HVAC businesses",
        features: JSON.stringify([
          "Unlimited projects",
          "Advanced heat load calculator",
          "Duct layout planning",
          "AC recommendations",
          "Full inventory management",
          "Invoice & payment tracking",
          "Priority support",
          "Up to 10 users",
          "Advanced reporting",
          "10GB storage"
        ]),
        limitations: JSON.stringify([
          "No worker tracking",
          "No geofencing"
        ]),
        monthlyPrice: 100.00,
        yearlyPrice: 1000.00,
        yearlyDiscount: 16,
        currency: "INR",
        isActive: true,
        isPopular: true,
        sortOrder: 2,
        maxUsers: 10,
        maxProjects: null, // Unlimited
        storageLimit: "10 GB",
        supportLevel: "priority",
        customFeatures: JSON.stringify({
          hvacCalculations: true,
          teamCollaboration: true,
          apiAccess: "standard",
          advancedReporting: true
        })
      }
    }),

    prisma.subscriptionPlan.create({
      data: {
        name: "enterprise",
        displayName: "Enterprise",
        description: "Complete solution for large HVAC operations",
        features: JSON.stringify([
          "Everything in Professional",
          "Real-time worker tracking",
          "GPS geofencing",
          "Mobile app access",
          "Advanced analytics",
          "Custom integrations",
          "Dedicated support",
          "Unlimited users",
          "Unlimited storage",
          "White-label options"
        ]),
        limitations: JSON.stringify([]),
        monthlyPrice: 200.00,
        yearlyPrice: 2000.00,
        yearlyDiscount: 16,
        currency: "INR",
        isActive: true,
        isPopular: false,
        sortOrder: 3,
        maxUsers: null,
        maxProjects: null,
        storageLimit: "Unlimited",
        supportLevel: "dedicated",
        customFeatures: JSON.stringify({
          multiLocation: true,
          whiteLabel: true,
          customTraining: true,
          advancedSecurity: true,
          customFields: true,
          apiAccess: "full",
          dedicatedManager: true
        })
      }
    }),

    // Additional plan for specific markets
    prisma.subscriptionPlan.create({
      data: {
        name: "contractor",
        displayName: "Contractor Pro",
        description: "Specialized plan for independent contractors and small teams",
        features: JSON.stringify([
          "Up to 20 projects",
          "Field service management",
          "Mobile-first design",
          "Quick estimates",
          "Basic HVAC calculations",
          "Customer management",
          "Invoice generation",
          "GPS tracking",
          "Photo documentation",
          "Priority support"
        ]),
        limitations: JSON.stringify([
          "Limited to 20 projects",
          "Up to 5 team members",
          "Basic reporting only"
        ]),
        monthlyPrice: 49.00,
        yearlyPrice: 490.00,
        yearlyDiscount: 16,
        currency: "USD",
        isActive: true,
        isPopular: false,
        sortOrder: 1.5,
        maxUsers: 5,
        maxProjects: 20,
        storageLimit: "5 GB",
        supportLevel: "priority",
        customFeatures: JSON.stringify({
          fieldService: true,
          gpsTracking: true,
          mobileFirst: true,
          quickEstimates: true
        })
      }
    })
  ])

  console.log('✅ Successfully created subscription plans:')
  subscriptionPlans.forEach(plan => {
    console.log(`  - ${plan.displayName}: $${plan.monthlyPrice}/month | $${plan.yearlyPrice}/year`)
  })

  // Create Companies
  console.log("🏢 Creating companies...")
  const superAdminCompany = await prisma.company.create({
    data: {
      name: "Duct Architect Platform",
      email: "admin@ductarchitect.com",
      phone: "+1 (555) 000-0000",
      address: "123 Platform St, Tech City, TC 12345",
      website: "https://ductarchitect.com",
      subscriptionPlan: "Enterprise",
      billingCycle: "Annual",
      status: "Active",
    },
  })

  const demoCompany = await prisma.company.create({
    data: {
      name: "ACME HVAC Services",
      email: "info@acmehvac.com",
      phone: "+1 (555) 123-4567",
      address: "456 Business Ave, Commerce City, CC 67890",
      website: "https://acmehvac.com",
      subscriptionPlan: "Free",
      billingCycle: "Monthly",
      status: "Active",
    },
  })

  const techCompany = await prisma.company.create({
    data: {
      name: "TechFlow HVAC Solutions",
      email: "contact@techflow.com",
      phone: "+1 (555) 777-8888",
      address: "789 Innovation Drive, Tech Valley, TV 54321",
      website: "https://techflow.com",
      subscriptionPlan: "Starter",
      billingCycle: "Monthly",
      status: "Trial",
    },
  })

  const yaminiCompany = await prisma.company.create({
    data: {
      name: "Yamini Enterprises",
      email: "yaminienterprises@gmail.com",
      phone: "+1 (555) 999-0000",
      address: "123 Business Street, Enterprise City, EC 12345",
      website: "https://yaminienterprises.com",
      subscriptionPlan: "Professional",
      billingCycle: "Monthly",
      status: "Active",
    },
  })

  // Create Users
  console.log("👥 Creating users...")
  const superAdmin = await createUser({
    email: "admin@ductarchitect.com",
    password: "password123",
    firstName: "Super",
    lastName: "Admin",
    phone: "+1 (555) 000-0001",
    role: "super_admin",
    companyId: superAdminCompany.id,
  })

  const adminUser = await createUser({
    email: "demo@acmehvac.com",
    password: "password123",
    firstName: "John",
    lastName: "Doe",
    phone: "+1 (555) 123-4568",
    role: "admin",
    companyId: demoCompany.id,
  })

  const managerUser = await createUser({
    email: "manager@acmehvac.com",
    password: "password123",
    firstName: "Sarah",
    lastName: "Johnson",
    phone: "+1 (555) 123-4570",
    role: "manager",
    companyId: demoCompany.id,
  })

  const technicianUser = await createUser({
    email: "technician@acmehvac.com",
    password: "password123",
    firstName: "Jane",
    lastName: "Smith",
    phone: "+1 (555) 123-4569",
    role: "technician",
    companyId: demoCompany.id,
  })

  const alkaUser = await createUser({
    email: "alkainfra@gmail.com",
    password: "password123",
    firstName: "Alka",
    lastName: "Infra",
    phone: "+1 (555) 999-9999",
    role: "user",
    companyId: demoCompany.id,
  })

  const techOwner = await createUser({
    email: "owner@techflow.com",
    password: "password123",
    firstName: "Michael",
    lastName: "Chen",
    phone: "+1 (555) 777-8889",
    role: "admin",
    companyId: techCompany.id,
  })

  const yaminiUser = await createUser({
    email: "yaminienterprises@gmail.com",
    password: "123456Mm#",
    firstName: "Yamini",
    lastName: "Enterprises",
    phone: "+1 (555) 999-0001",
    role: "admin",
    companyId: yaminiCompany.id,
  })

  // Create Suppliers
  console.log("🚚 Creating suppliers...")
  const suppliers = await Promise.all([
    prisma.supplier.create({
      data: {
        name: "HVAC Parts Direct",
        contactPerson: "Robert Wilson",
        email: "sales@hvacpartsdirect.com",
        phone: "+1 (555) 201-3000",
        address: "100 Industrial Way",
        city: "Manufacturing City",
        state: "MC",
        zipCode: "12345",
        category: "Equipment",
        paymentTerms: "Net 30",
        notes: "Primary supplier for HVAC equipment and parts",
        status: "active",
        companyId: demoCompany.id,
      },
    }),
    prisma.supplier.create({
      data: {
        name: "Duct Supply Co",
        contactPerson: "Lisa Anderson",
        email: "orders@ductsupply.com",
        phone: "+1 (555) 202-4000",
        address: "250 Warehouse Blvd",
        city: "Supply Town",
        state: "ST",
        zipCode: "67890",
        category: "Ductwork",
        paymentTerms: "Net 15",
        notes: "Specialized in ductwork and fittings",
        status: "active",
        companyId: demoCompany.id,
      },
    }),
    prisma.supplier.create({
      data: {
        name: "Tools & More Inc",
        contactPerson: "David Brown",
        email: "info@toolsandmore.com",
        phone: "+1 (555) 203-5000",
        address: "500 Tool Street",
        city: "Hardware City",
        state: "HC",
        zipCode: "11111",
        category: "Tools",
        paymentTerms: "Net 30",
        notes: "Hand tools and equipment supplier",
        status: "active",
        companyId: demoCompany.id,
      },
    }),
  ])

  // Create Inventory Items
  console.log("📦 Creating inventory items...")
  const inventoryItems = await Promise.all([
    prisma.inventoryItem.create({
      data: {
        name: "Central Air Conditioner - 3 Ton",
        description: "High-efficiency central air conditioning unit",
        sku: "AC-3TON-001",
        category: "HVAC Equipment",
        unit: "Each",
        brand: "Carrier",
        model: "24ACC636A003",
        specifications: "36,000 BTU/hr, SEER 16, R-410A refrigerant",
        quantity: 5,
        minStock: 2,
        unitPrice: 2500.00,
        location: "Warehouse A-1",
        status: "active",
        companyId: demoCompany.id,
        supplierId: suppliers[0].id,
      } as any,
    }),
    prisma.inventoryItem.create({
      data: {
        name: "Gas Furnace - 80,000 BTU",
        description: "Natural gas furnace with 80% AFUE",
        sku: "FUR-80K-001",
        category: "HVAC Equipment",
        unit: "Each",
        brand: "Lennox",
        model: "ML180UH070P36A",
        specifications: "80,000 BTU/hr input, 80% AFUE, Natural Gas",
        quantity: 3,
        minStock: 1,
        unitPrice: 1800.00,
        location: "Warehouse A-2",
        status: "active",
        companyId: demoCompany.id,
        supplierId: suppliers[0].id,
      } as any,
    }),
    prisma.inventoryItem.create({
      data: {
        name: "Galvanized Steel Duct - 6 inch",
        description: "Round galvanized steel ductwork",
        sku: "DUCT-GAL-6",
        category: "Ductwork",
        unit: "Linear Foot",
        brand: "Generic",
        model: "GS-6-ROUND",
        specifications: "6-inch diameter, 26 gauge galvanized steel",
        quantity: 500,
        minStock: 100,
        unitPrice: 8.50,
        location: "Warehouse B-1",
        status: "active",
        companyId: demoCompany.id,
        supplierId: suppliers[1].id,
      } as any,
    }),
    prisma.inventoryItem.create({
      data: {
        name: "Flexible Duct - 8 inch",
        description: "Insulated flexible ductwork",
        sku: "DUCT-FLEX-8",
        category: "Ductwork",
        unit: "Linear Foot",
        brand: "FlexAir",
        model: "FA-8-INS",
        specifications: "8-inch diameter, R-6 insulation, vinyl jacket",
        quantity: 300,
        minStock: 50,
        unitPrice: 12.75,
        location: "Warehouse B-2",
        status: "active",
        companyId: demoCompany.id,
        supplierId: suppliers[1].id,
      } as any,
    }),
    prisma.inventoryItem.create({
      data: {
        name: "Digital Manifold Gauge Set",
        description: "Professional digital manifold gauge set",
        sku: "TOOL-GAUGE-001",
        category: "Tools",
        unit: "Each",
        brand: "Fieldpiece",
        model: "SMAN460",
        specifications: "4-port digital manifold, Bluetooth enabled",
        quantity: 8,
        minStock: 2,
        unitPrice: 450.00,
        location: "Tool Room A",
        status: "active",
        companyId: demoCompany.id,
        supplierId: suppliers[2].id,
      } as any,
    }),
    prisma.inventoryItem.create({
      data: {
        name: "Refrigerant R-410A - 25lb",
        description: "R-410A refrigerant cylinder",
        sku: "REF-410A-25",
        category: "Refrigerants",
        unit: "Each",
        brand: "Honeywell",
        model: "R410A-25",
        specifications: "25 lb cylinder, R-410A refrigerant",
        quantity: 12,
        minStock: 3,
        unitPrice: 180.00,
        location: "Refrigerant Storage",
        status: "active",
        companyId: demoCompany.id,
        supplierId: suppliers[0].id,
      } as any,
    }),
  ])

  // Create Projects
  console.log("🏗️ Creating projects...")
  const projects = await Promise.all([
    // Large Commercial Project - In Progress
    prisma.project.create({
      data: {
        name: "Downtown Office Building HVAC Installation",
        description: "Complete HVAC system installation for a 5-story office building including ductwork, equipment, and controls. Features high-efficiency VRF system with individual zone controls and energy recovery ventilation.",
        status: "In Progress",
        priority: "high",
        projectType: "Commercial Installation",
        clientName: "Metro Properties LLC",
        clientEmail: "facilities@metroproperties.com",
        clientPhone: "+1 (555) 300-4000",
        locationAddress: "123 Business District Ave",
        locationCity: "Metro City",
        locationState: "MC",
        locationZip: "12345",
        budget: 125000.00,
        startDate: new Date("2024-01-15"),
        endDate: new Date("2024-04-30"),
        estimatedDuration: 105,
        requiresPermit: true,
        hasExistingSystem: false,
        notes: "New construction project requiring complete HVAC system design and installation. Includes 50+ zones with individual temperature control and smart building integration.",
        companyId: demoCompany.id,
        createdById: adminUser.id,
        projectManagerId: managerUser.id,
      },
    }),
    // Residential Project - Planning
    prisma.project.create({
      data: {
        name: "Residential Home HVAC Replacement",
        description: "Replace existing HVAC system in 2,500 sq ft residential home with high-efficiency heat pump system and smart thermostat integration.",
        status: "Pending",
        priority: "medium",
        projectType: "Residential Replacement",
        clientName: "Johnson Family",
        clientEmail: "mike.johnson@email.com",
        clientPhone: "+1 (555) 400-5000",
        locationAddress: "456 Suburban Lane",
        locationCity: "Hometown",
        locationState: "HT",
        locationZip: "67890",
        budget: 15000.00,
        startDate: new Date("2024-02-01"),
        endDate: new Date("2024-02-15"),
        estimatedDuration: 14,
        requiresPermit: true,
        hasExistingSystem: true,
        notes: "Replace 20-year-old system with high-efficiency equipment. Client wants smart home integration and zoning capabilities.",
        companyId: demoCompany.id,
        createdById: adminUser.id,
        projectManagerId: managerUser.id,
      },
    }),
    // Commercial Ventilation - Completed
    prisma.project.create({
      data: {
        name: "Restaurant Kitchen Ventilation System",
        description: "Install commercial kitchen ventilation system with make-up air unit and fire suppression integration for high-volume restaurant.",
        status: "Completed",
        priority: "high",
        projectType: "Commercial Ventilation",
        clientName: "Tony's Italian Restaurant",
        clientEmail: "tony@tonysitalian.com",
        clientPhone: "+1 (555) 500-6000",
        locationAddress: "789 Food Court Plaza",
        locationCity: "Culinary City",
        locationState: "CC",
        locationZip: "11111",
        budget: 35000.00,
        startDate: new Date("2023-11-01"),
        endDate: new Date("2023-12-15"),
        estimatedDuration: 44,
        requiresPermit: true,
        hasExistingSystem: false,
        notes: "Commercial kitchen exhaust system with fire suppression integration. Includes grease extraction and air quality monitoring.",
        companyId: demoCompany.id,
        createdById: adminUser.id,
        projectManagerId: managerUser.id,
      },
    }),
    // Industrial Project - In Progress
    prisma.project.create({
      data: {
        name: "Manufacturing Facility Climate Control",
        description: "Install specialized HVAC system for manufacturing facility with clean room requirements and process cooling needs.",
        status: "In Progress",
        priority: "high",
        projectType: "Industrial Installation",
        clientName: "Precision Manufacturing Inc",
        clientEmail: "facilities@precisionmfg.com",
        clientPhone: "+1 (555) 600-7000",
        locationAddress: "1000 Industrial Blvd",
        locationCity: "Manufacturing City",
        locationState: "MC",
        locationZip: "54321",
        budget: 250000.00,
        startDate: new Date("2024-01-01"),
        endDate: new Date("2024-06-30"),
        estimatedDuration: 180,
        requiresPermit: true,
        hasExistingSystem: true,
        notes: "Complex industrial HVAC system with clean room specifications, process cooling, and specialized filtration requirements.",
        companyId: demoCompany.id,
        createdById: managerUser.id,
        projectManagerId: adminUser.id,
      },
    }),
    // Healthcare Project - Planning
    prisma.project.create({
      data: {
        name: "Medical Clinic HVAC Upgrade",
        description: "Upgrade HVAC system for medical clinic with enhanced filtration, humidity control, and air quality monitoring for patient safety.",
        status: "Pending",
        priority: "high",
        projectType: "Healthcare Installation",
        clientName: "Metro Health Clinic",
        clientEmail: "admin@metrohealth.com",
        clientPhone: "+1 (555) 700-8000",
        locationAddress: "555 Medical Center Dr",
        locationCity: "Health City",
        locationState: "HC",
        locationZip: "98765",
        budget: 75000.00,
        startDate: new Date("2024-03-01"),
        endDate: new Date("2024-05-15"),
        estimatedDuration: 75,
        requiresPermit: true,
        hasExistingSystem: true,
        notes: "Healthcare facility requiring specialized HVAC with HEPA filtration, humidity control, and negative pressure capabilities.",
        companyId: demoCompany.id,
        createdById: adminUser.id,
        projectManagerId: managerUser.id,
      },
    }),
    // Residential New Construction - Completed
    prisma.project.create({
      data: {
        name: "Luxury Home HVAC Installation",
        description: "Complete HVAC system installation for 4,500 sq ft luxury home with geothermal heat pump and radiant floor heating.",
        status: "Completed",
        priority: "medium",
        projectType: "Residential Installation",
        clientName: "Thompson Family",
        clientEmail: "james.thompson@email.com",
        clientPhone: "+1 (555) 800-9000",
        locationAddress: "777 Executive Estates",
        locationCity: "Luxury Hills",
        locationState: "LH",
        locationZip: "11111",
        budget: 45000.00,
        startDate: new Date("2023-08-01"),
        endDate: new Date("2023-10-15"),
        estimatedDuration: 75,
        requiresPermit: true,
        hasExistingSystem: false,
        notes: "High-end residential project with geothermal system, radiant heating, and smart home integration.",
        companyId: demoCompany.id,
        createdById: managerUser.id,
        projectManagerId: adminUser.id,
      },
    }),
    // Retail Project - On Hold
    prisma.project.create({
      data: {
        name: "Shopping Center HVAC Maintenance",
        description: "Comprehensive HVAC maintenance and upgrade for 50,000 sq ft shopping center with multiple tenant spaces.",
        status: "On Hold",
        priority: "medium",
        projectType: "Commercial Maintenance",
        clientName: "Retail Properties Group",
        clientEmail: "maintenance@retailproperties.com",
        clientPhone: "+1 (555) 900-1000",
        locationAddress: "2000 Commerce Way",
        locationCity: "Retail City",
        locationState: "RC",
        locationZip: "22222",
        budget: 85000.00,
        startDate: new Date("2024-02-15"),
        endDate: new Date("2024-04-30"),
        estimatedDuration: 75,
        requiresPermit: false,
        hasExistingSystem: true,
        notes: "Project on hold due to tenant lease negotiations. Will resume once new tenants are confirmed.",
        companyId: demoCompany.id,
        createdById: adminUser.id,
        projectManagerId: managerUser.id,
      },
    }),
    // Educational Project - Planning
    prisma.project.create({
      data: {
        name: "Elementary School HVAC Renovation",
        description: "Complete HVAC system renovation for 30,000 sq ft elementary school with improved air quality and energy efficiency.",
        status: "Pending",
        priority: "high",
        projectType: "Educational Installation",
        clientName: "Metro School District",
        clientEmail: "facilities@metroschools.edu",
        clientPhone: "+1 (555) 100-2000",
        locationAddress: "300 Education Ave",
        locationCity: "School City",
        locationState: "SC",
        locationZip: "33333",
        budget: 180000.00,
        startDate: new Date("2024-06-01"),
        endDate: new Date("2024-08-31"),
        estimatedDuration: 90,
        requiresPermit: true,
        hasExistingSystem: true,
        notes: "Educational facility requiring enhanced air quality, noise reduction, and energy efficiency improvements.",
        companyId: demoCompany.id,
        createdById: managerUser.id,
        projectManagerId: adminUser.id,
      },
    }),
  ])

  // Create Workflow Stages for projects
  console.log("📋 Creating workflow stages...")

  // Predefined workflow stages matching the API route
  const PREDEFINED_WORKFLOW_STAGES = [
    {
      title: "Diagram",
      name: "Diagram",
      description: "Upload and manage project diagrams and technical drawings",
      order: 1,
      estimatedDuration: 1,
      status: "pending" as const,
      deliverables: ["Project diagrams", "Technical drawings", "Reference documents"],
    },
    {
      title: "Heat Load Calculation",
      name: "Heat Load Calculation",
      description: "Calculate heating and cooling requirements",
      order: 2,
      estimatedDuration: 3,
      status: "pending" as const,
      deliverables: ["Heat load analysis", "Cooling load calculation", "Equipment sizing recommendations"],
    },
    {
      title: "Site Survey",
      name: "Site Survey",
      description: "Initial site assessment and measurements",
      order: 3,
      estimatedDuration: 2,
      status: "pending" as const,
      deliverables: ["Site measurements", "Existing system assessment", "Access requirements", "Safety considerations"],
    },
    {
      title: "System Type Recommendation",
      name: "System Type Recommendation",
      description: "Recommend appropriate HVAC system type",
      order: 4,
      estimatedDuration: 2,
      status: "pending" as const,
      deliverables: ["System type selection", "Equipment specifications", "Efficiency ratings"],
    },
    {
      title: "Equipment Procurement",
      name: "Equipment Procurement",
      description: "Source and order required equipment",
      order: 5,
      estimatedDuration: 7,
      status: "pending" as const,
      deliverables: ["Equipment orders", "Delivery schedules", "Warranty documentation"],
    },
    {
      title: "Ductwork Planning",
      name: "Ductwork Planning",
      description: "Design ductwork layout and specifications",
      order: 6,
      estimatedDuration: 4,
      status: "pending" as const,
      deliverables: ["Ductwork drawings", "Material specifications", "Installation sequence"],
    },
    {
      title: "Ventilation & Fresh Air Planning",
      name: "Ventilation & Fresh Air Planning",
      description: "Plan ventilation and fresh air requirements",
      order: 7,
      estimatedDuration: 3,
      status: "pending" as const,
      deliverables: ["Ventilation calculations", "Fresh air requirements", "Air quality standards"],
    },
    {
      title: "Material Estimation & BoM",
      name: "Material Estimation & BoM",
      description: "Create detailed bill of materials",
      order: 8,
      estimatedDuration: 2,
      status: "pending" as const,
      deliverables: ["Bill of materials", "Cost estimates", "Material schedules"],
    },
    {
      title: "Inventory Management",
      name: "Inventory Management",
      description: "Manage and track project inventory items",
      order: 9,
      estimatedDuration: 3,
      status: "pending" as const,
      deliverables: ["Inventory selection", "Item tracking", "Installation readiness"],
    },
    {
      title: "Installation Management",
      name: "Installation Management",
      description: "Oversee system installation",
      order: 10,
      estimatedDuration: 10,
      status: "pending" as const,
      deliverables: ["Installation progress", "Quality checkpoints", "Safety compliance"],
    },
    {
      title: "System Testing & Balancing",
      name: "System Testing & Balancing",
      description: "Test and balance the HVAC system",
      order: 11,
      estimatedDuration: 3,
      status: "pending" as const,
      deliverables: ["Test results", "Balancing report", "Performance verification"],
    },
    {
      title: "Inspection & Compliance",
      name: "Inspection & Compliance",
      description: "Ensure code compliance and inspections",
      order: 12,
      estimatedDuration: 2,
      status: "pending" as const,
      deliverables: ["Inspection reports", "Compliance certificates", "Code verification"],
    },
    {
      title: "Commissioning & Handover",
      name: "Commissioning & Handover",
      description: "Commission system and handover to client",
      order: 13,
      estimatedDuration: 2,
      status: "pending" as const,
      deliverables: ["Commissioning report", "System documentation", "Training materials"],
    },
    {
      title: "Maintenance Scheduling",
      name: "Maintenance Scheduling",
      description: "Set up maintenance schedule and documentation",
      order: 14,
      estimatedDuration: 1,
      status: "pending" as const,
      deliverables: ["Maintenance schedule", "Service documentation", "Warranty information"],
    },
  ]

  // Create workflow stages for each project
  const allWorkflowStages = []
  for (let i = 0; i < projects.length; i++) {
    const project = projects[i]
    const projectStages = []

    for (const stageData of PREDEFINED_WORKFLOW_STAGES) {
      // Determine stage status based on project status
      let stageStatus: "pending" | "in_progress" | "completed" | "blocked" = stageData.status
      let progress = 0
      let actualDuration: number | null = null
      let startDate: Date | null = null
      let endDate: Date | null = null

      if (project.status === "Completed") {
        stageStatus = "completed"
        progress = 100
        actualDuration = stageData.estimatedDuration
        startDate = new Date(project.startDate!.getTime() + (stageData.order - 1) * 7 * 24 * 60 * 60 * 1000)
        endDate = new Date(startDate.getTime() + stageData.estimatedDuration * 24 * 60 * 60 * 1000)
      } else if (project.status === "In Progress") {
        if (stageData.order <= 3) {
          stageStatus = "completed"
          progress = 100
          actualDuration = stageData.estimatedDuration
          startDate = new Date(project.startDate!.getTime() + (stageData.order - 1) * 7 * 24 * 60 * 60 * 1000)
          endDate = new Date(startDate.getTime() + stageData.estimatedDuration * 24 * 60 * 60 * 1000)
        } else if (stageData.order === 4) {
          stageStatus = "in_progress"
          progress = 60
          startDate = new Date(project.startDate!.getTime() + (stageData.order - 1) * 7 * 24 * 60 * 60 * 1000)
        } else {
          stageStatus = "pending"
        }
      } else if (project.status === "On Hold") {
        if (stageData.order <= 2) {
          stageStatus = "completed"
          progress = 100
          actualDuration = stageData.estimatedDuration
          startDate = new Date(project.startDate!.getTime() + (stageData.order - 1) * 7 * 24 * 60 * 60 * 1000)
          endDate = new Date(startDate.getTime() + stageData.estimatedDuration * 24 * 60 * 60 * 1000)
        } else {
          stageStatus = "blocked"
        }
      }

      const stage = await prisma.workflowStage.create({
        data: {
          projectId: project.id,
          companyId: demoCompany.id,
          title: stageData.title,
          name: stageData.name,
          description: stageData.description,
          order: stageData.order,
          status: stageStatus,
          progress: progress,
          estimatedDuration: stageData.estimatedDuration,
          actualDuration: actualDuration,
          startDate: startDate,
          endDate: endDate,
          deliverables: JSON.stringify(stageData.deliverables),
          createdById: project.createdById,
        },
      })

      projectStages.push(stage)
      allWorkflowStages.push(stage)
    }
  }

  // Create Workflow Tasks for each stage
  console.log("📝 Creating workflow tasks...")

  // Default tasks for each stage type
  const getDefaultTasksForStage = (stageName: string, stageId: string, projectStatus: string) => {
    const baseTasks: Array<{
      title: string
      name: string
      description: string
      priority: "low" | "medium" | "high" | "critical"
      status: "pending" | "in_progress" | "completed" | "blocked"
      order: number
      dueDate: Date | null
      completedDate: Date | null
      assigneeId: string | null
    }> = [
        {
          title: `${stageName} - Planning`,
          name: `${stageName} - Planning`,
          description: `Plan and prepare for ${stageName.toLowerCase()}`,
          priority: "medium" as const,
          status: projectStatus === "Completed" ? "completed" as const :
            projectStatus === "In Progress" && stageName.includes("Site Survey") ? "completed" as const :
              projectStatus === "In Progress" && stageName.includes("Heat Load") ? "completed" as const :
                projectStatus === "In Progress" && stageName.includes("System Type") ? "completed" as const :
                  projectStatus === "In Progress" && stageName.includes("Equipment Procurement") ? "in_progress" as const :
                    "pending" as const,
          order: 1,
          dueDate: null,
          completedDate: projectStatus === "Completed" ? new Date() : null,
          assigneeId: null,
        },
        {
          title: `${stageName} - Execution`,
          name: `${stageName} - Execution`,
          description: `Execute ${stageName.toLowerCase()} activities`,
          priority: "high" as const,
          status: projectStatus === "Completed" ? "completed" as const :
            projectStatus === "In Progress" && stageName.includes("Equipment Procurement") ? "in_progress" as const :
              "pending" as const,
          order: 2,
          dueDate: null,
          completedDate: projectStatus === "Completed" ? new Date() : null,
          assigneeId: null,
        },
        {
          title: `${stageName} - Review`,
          name: `${stageName} - Review`,
          description: `Review and validate ${stageName.toLowerCase()} completion`,
          priority: "medium" as const,
          status: projectStatus === "Completed" ? "completed" as const : "pending" as const,
          order: 12,
          dueDate: null,
          completedDate: projectStatus === "Completed" ? new Date() : null,
          assigneeId: null,
        },
      ]

    // Assign specific users based on stage type
    baseTasks.forEach((task, index) => {
      if (stageName.includes("Site Survey") || stageName.includes("Installation")) {
        task.assigneeId = technicianUser.id
      } else if (stageName.includes("Heat Load") || stageName.includes("System Type") || stageName.includes("Equipment")) {
        task.assigneeId = managerUser.id
      } else if (stageName.includes("Testing") || stageName.includes("Inspection")) {
        task.assigneeId = technicianUser.id
      } else {
        task.assigneeId = index % 2 === 0 ? managerUser.id : technicianUser.id
      }
    })

    return baseTasks
  }

  // Create tasks for all workflow stages
  for (const stage of allWorkflowStages) {
    const project = projects.find(p => p.id === stage.projectId)!
    const defaultTasks = getDefaultTasksForStage(stage.name, stage.id, project.status)

    for (const taskData of defaultTasks) {
      await prisma.workflowTask.create({
        data: {
          stageId: stage.id,
          companyId: demoCompany.id,
          title: taskData.title,
          name: taskData.name,
          description: taskData.description,
          priority: taskData.priority,
          status: taskData.status,
          order: taskData.order,
          dueDate: taskData.dueDate,
          completedDate: taskData.completedDate,
          assigneeId: taskData.assigneeId,
          createdById: stage.createdById,
        },
      })
    }
  }

  // Create Purchase Orders
  console.log("📝 Creating purchase orders...")
  const purchaseOrders = await Promise.all([
    prisma.purchaseOrder.create({
      data: {
        orderNumber: "PO-2024-001",
        status: "delivered",
        orderDate: new Date("2024-01-10"),
        expectedDeliveryDate: new Date("2024-01-20"),
        totalAmount: 8500.00,
        notes: "Equipment for downtown office building project",
        companyId: demoCompany.id,
        supplierId: suppliers[0].id,
        createdBy: adminUser.id,
      },
    }),
    prisma.purchaseOrder.create({
      data: {
        orderNumber: "PO-2024-002",
        status: "confirmed",
        orderDate: new Date("2024-01-25"),
        expectedDeliveryDate: new Date("2024-02-05"),
        totalAmount: 3200.00,
        notes: "Ductwork materials for residential project",
        companyId: demoCompany.id,
        supplierId: suppliers[1].id,
        createdBy: managerUser.id,
      },
    }),
  ])

  // Create Purchase Order Items
  await Promise.all([
    prisma.purchaseOrderItem.create({
      data: {
        quantity: 2,
        unitPrice: 2500.00,
        totalPrice: 5000.00,
        receivedQty: 2,
        purchaseOrderId: purchaseOrders[0].id,
        itemId: inventoryItems[0].id,
      },
    }),
    prisma.purchaseOrderItem.create({
      data: {
        quantity: 2,
        unitPrice: 1800.00,
        totalPrice: 3600.00,
        receivedQty: 2,
        purchaseOrderId: purchaseOrders[0].id,
        itemId: inventoryItems[1].id,
      },
    }),
  ])

  // Create Invoices
  console.log("💰 Creating invoices...")
  const invoices = await Promise.all([
    prisma.invoice.create({
      data: {
        invoiceNumber: "INV-2024-001",
        status: "paid",
        issueDate: new Date("2024-01-30"),
        dueDate: new Date("2024-02-29"),
        subtotal: 45000.00,
        tax: 3600.00,
        total: 48600.00,
        notes: "Phase 1 payment for downtown office building HVAC installation",
        milestone: "Equipment Installation Complete",
        paymentTerms: "Net 30",
        clientName: "Metro Properties LLC",
        clientEmail: "facilities@metroproperties.com",
        clientAddress: "123 Business District Ave, Metro City, MC 12345",
        companyId: demoCompany.id,
        projectId: projects[0].id,
        createdBy: adminUser.id,
      },
    }),
    prisma.invoice.create({
      data: {
        invoiceNumber: "INV-2024-002",
        status: "sent",
        issueDate: new Date("2024-02-01"),
        dueDate: new Date("2024-03-03"),
        subtotal: 12500.00,
        tax: 1000.00,
        total: 13500.00,
        notes: "Residential HVAC system replacement",
        milestone: "System Installation",
        paymentTerms: "Net 30",
        clientName: "Johnson Family",
        clientEmail: "mike.johnson@email.com",
        clientAddress: "456 Suburban Lane, Hometown, HT 67890",
        companyId: demoCompany.id,
        projectId: projects[1].id,
        createdBy: adminUser.id,
      },
    }),
  ])

  // Create Invoice Items
  await Promise.all([
    prisma.invoiceItem.create({
      data: {
        description: "HVAC Equipment Installation",
        quantity: 1,
        unitPrice: 25000.00,
        total: 25000.00,
        invoiceId: invoices[0].id,
      },
    }),
    prisma.invoiceItem.create({
      data: {
        description: "Ductwork Installation",
        quantity: 1,
        unitPrice: 15000.00,
        total: 15000.00,
        invoiceId: invoices[0].id,
      },
    }),
    prisma.invoiceItem.create({
      data: {
        description: "Labor and Installation",
        quantity: 40,
        unitPrice: 125.00,
        total: 5000.00,
        invoiceId: invoices[0].id,
      },
    }),
  ])

  // Create Duct Projects and HVAC Calculations
  console.log("🔢 Creating HVAC calculations...")

  // Create duct projects for different project types
  const ductProjects = await Promise.all([
    // Office Building
    prisma.ductProject.create({
      data: {
        name: "Downtown Office Building Duct Design",
        description: "Complete ductwork design for 5-story office building with VRF system",
        unit: "Imperial",
        status: "active",
        projectId: projects[0].id,
        companyId: demoCompany.id,
        createdById: managerUser.id,
      },
    }),
    // Restaurant
    prisma.ductProject.create({
      data: {
        name: "Restaurant Kitchen Ventilation Design",
        description: "Commercial kitchen exhaust and make-up air system design",
        unit: "Imperial",
        status: "active",
        projectId: projects[2].id,
        companyId: demoCompany.id,
        createdById: managerUser.id,
      },
    }),
    // Manufacturing Facility
    prisma.ductProject.create({
      data: {
        name: "Manufacturing Facility Climate Control",
        description: "Industrial HVAC system with clean room specifications",
        unit: "Imperial",
        status: "active",
        projectId: projects[3].id,
        companyId: demoCompany.id,
        createdById: managerUser.id,
      },
    }),
    // Luxury Home
    prisma.ductProject.create({
      data: {
        name: "Luxury Home Geothermal System",
        description: "Geothermal heat pump system with radiant floor heating",
        unit: "Imperial",
        status: "active",
        projectId: projects[5].id,
        companyId: demoCompany.id,
        createdById: managerUser.id,
      },
    }),
  ])

  // Create comprehensive HVAC calculations for different spaces
  const hvacCalculations = await Promise.all([
    // Office Building - Multiple floors
    prisma.hvacCalculation.create({
      data: {
        spaceName: "Office Floor 1 - Open Plan",
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
        sizeSqrft: 2500.0,
        sizeCuft: 25000.0,
        rev: "A",
        ductProjectId: ductProjects[0].id,
        spaceInput: JSON.stringify({
          buildingType: "Office",
          occupancy: 50,
          lighting: 2.5,
          equipment: 1.5,
          infiltration: 0.5,
          ventilation: 15,
          designTemp: { cooling: 75, heating: 70 },
          outdoorTemp: { summer: 95, winter: 10 },
          windows: { area: 500, uValue: 0.35, shgc: 0.25 },
          walls: { area: 2000, uValue: 0.15 },
          roof: { area: 2500, uValue: 0.08 }
        }),
        spaceOutput: JSON.stringify({
          coolingLoad: 125000,
          heatingLoad: 85000,
          cfm: 4200,
          tonnage: 10.4,
          ductSizing: { supply: "16x20", return: "20x24" },
          equipment: "VRF Outdoor Unit - 10.5 Tons",
          efficiency: "SEER 18.5"
        }),
      },
    }),
    prisma.hvacCalculation.create({
      data: {
        spaceName: "Office Floor 2 - Conference Rooms",
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
        sizeSqrft: 1800.0,
        sizeCuft: 18000.0,
        rev: "A",
        ductProjectId: ductProjects[0].id,
        spaceInput: JSON.stringify({
          buildingType: "Office",
          occupancy: 30,
          lighting: 3.0,
          equipment: 2.0,
          infiltration: 0.3,
          ventilation: 20,
          designTemp: { cooling: 72, heating: 68 },
          outdoorTemp: { summer: 95, winter: 10 }
        }),
        spaceOutput: JSON.stringify({
          coolingLoad: 85000,
          heatingLoad: 60000,
          cfm: 2800,
          tonnage: 7.1,
          ductSizing: { supply: "12x16", return: "16x20" },
          equipment: "VRF Indoor Unit - 7 Tons",
          efficiency: "SEER 18.5"
        }),
      },
    }),
    // Restaurant Kitchen
    prisma.hvacCalculation.create({
      data: {
        spaceName: "Kitchen - Cooking Area",
        projectId: projects[2].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
        sizeSqrft: 800.0,
        sizeCuft: 8000.0,
        rev: "A",
        ductProjectId: ductProjects[1].id,
        spaceInput: JSON.stringify({
          buildingType: "Restaurant",
          occupancy: 8,
          lighting: 2.0,
          equipment: 15.0, // High heat load from cooking equipment
          infiltration: 1.0,
          ventilation: 50, // High ventilation for grease and odors
          designTemp: { cooling: 78, heating: 72 },
          outdoorTemp: { summer: 95, winter: 10 },
          cookingEquipment: { gasRange: 2, fryer: 1, grill: 1, oven: 2 }
        }),
        spaceOutput: JSON.stringify({
          coolingLoad: 180000,
          heatingLoad: 45000,
          cfm: 6000,
          tonnage: 15.0,
          ductSizing: { supply: "20x30", return: "24x36" },
          equipment: "Make-up Air Unit - 15 Tons",
          efficiency: "EER 12.5",
          exhaustRate: 8000
        }),
      },
    }),
    // Manufacturing Clean Room
    prisma.hvacCalculation.create({
      data: {
        spaceName: "Clean Room - Assembly Area",
        projectId: projects[3].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
        sizeSqrft: 2000.0,
        sizeCuft: 20000.0,
        rev: "A",
        ductProjectId: ductProjects[2].id,
        spaceInput: JSON.stringify({
          buildingType: "Manufacturing",
          occupancy: 12,
          lighting: 1.5,
          equipment: 8.0,
          infiltration: 0.1, // Very low infiltration for clean room
          ventilation: 100, // High air changes for clean room
          designTemp: { cooling: 70, heating: 68 },
          outdoorTemp: { summer: 95, winter: 10 },
          cleanRoomClass: "ISO 8",
          filtration: "HEPA"
        }),
        spaceOutput: JSON.stringify({
          coolingLoad: 220000,
          heatingLoad: 120000,
          cfm: 12000,
          tonnage: 18.3,
          ductSizing: { supply: "24x40", return: "30x48" },
          equipment: "Clean Room AHU - 18 Tons",
          efficiency: "EER 14.0",
          airChanges: 20
        }),
      },
    }),
    // Luxury Home - Living Area
    prisma.hvacCalculation.create({
      data: {
        spaceName: "Main Living Area",
        projectId: projects[5].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
        sizeSqrft: 1500.0,
        sizeCuft: 15000.0,
        rev: "A",
        ductProjectId: ductProjects[3].id,
        spaceInput: JSON.stringify({
          buildingType: "Residential",
          occupancy: 4,
          lighting: 1.5,
          equipment: 0.8,
          infiltration: 0.3,
          ventilation: 8,
          designTemp: { cooling: 76, heating: 72 },
          outdoorTemp: { summer: 90, winter: 15 },
          windows: { area: 300, uValue: 0.25, shgc: 0.20 },
          walls: { area: 1200, uValue: 0.08 },
          roof: { area: 1500, uValue: 0.05 }
        }),
        spaceOutput: JSON.stringify({
          coolingLoad: 45000,
          heatingLoad: 35000,
          cfm: 1500,
          tonnage: 3.8,
          ductSizing: { supply: "8x12", return: "10x14" },
          equipment: "Geothermal Heat Pump - 4 Tons",
          efficiency: "COP 4.2",
          radiantHeating: true
        }),
      },
    }),
  ])

  // Create duct calculations for different systems
  const ductCalculations = await Promise.all([
    // Office Building Main Trunk
    prisma.ductCalculation.create({
      data: {
        projectId: ductProjects[0].id,
        productName: "Office Building Main Trunk",
        unit: "Imperial",
        ductData: JSON.stringify([
          {
            section: "Main Trunk",
            cfm: 4200,
            velocity: 1200,
            diameter: 20,
            length: 50,
            pressureDrop: 0.08
          },
          {
            section: "Branch 1 - Floor 1",
            cfm: 1400,
            velocity: 800,
            diameter: 14,
            length: 25,
            pressureDrop: 0.05
          },
          {
            section: "Branch 2 - Floor 2",
            cfm: 1200,
            velocity: 750,
            diameter: 12,
            length: 20,
            pressureDrop: 0.04
          }
        ]),
      },
    }),
    // Restaurant Exhaust System
    prisma.ductCalculation.create({
      data: {
        projectId: ductProjects[1].id,
        productName: "Kitchen Exhaust System",
        unit: "Imperial",
        ductData: JSON.stringify([
          {
            section: "Main Exhaust Trunk",
            cfm: 8000,
            velocity: 1800,
            diameter: 24,
            length: 30,
            pressureDrop: 0.12
          },
          {
            section: "Hood Connection",
            cfm: 2000,
            velocity: 1500,
            diameter: 16,
            length: 8,
            pressureDrop: 0.06
          }
        ]),
      },
    }),
    // Clean Room Supply System
    prisma.ductCalculation.create({
      data: {
        projectId: ductProjects[2].id,
        productName: "Clean Room Supply System",
        unit: "Imperial",
        ductData: JSON.stringify([
          {
            section: "Main Supply Trunk",
            cfm: 12000,
            velocity: 1000,
            diameter: 30,
            length: 40,
            pressureDrop: 0.15
          },
          {
            section: "Clean Room Supply",
            cfm: 6000,
            velocity: 800,
            diameter: 20,
            length: 15,
            pressureDrop: 0.08
          }
        ]),
      },
    }),
  ])

  // Create Tasks and Work Logs
  console.log("📋 Creating tasks...")
  const task = await prisma.task.create({
    data: {
      title: "Complete site survey for downtown office",
      description: "Perform detailed site survey and measurements",
      status: "Completed",
      priority: "High",
      dueDate: new Date("2024-01-20"),
      projectId: projects[0].id,
      assignedTo: technicianUser.id,
    },
  })

  await prisma.workLog.create({
    data: {
      description: "Site survey and initial measurements",
      hours: 8.0,
      date: new Date("2024-01-18"),
      userId: technicianUser.id,
      projectId: projects[0].id,
      taskId: task.id,
    },
  })

  // Create Activity Logs
  console.log("📊 Creating activity logs...")
  const activityLogs = await Promise.all([
    // Project Creation Logs
    prisma.activityLog.create({
      data: {
        action: "project_created",
        description: "Created new project: Downtown Office Building HVAC Installation",
        metadata: JSON.stringify({ projectId: projects[0].id, projectName: projects[0].name, clientName: projects[0].clientName }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    prisma.activityLog.create({
      data: {
        action: "project_created",
        description: "Created new project: Residential Home HVAC Replacement",
        metadata: JSON.stringify({ projectId: projects[1].id, projectName: projects[1].name, clientName: projects[1].clientName }),
        projectId: projects[1].id,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    prisma.activityLog.create({
      data: {
        action: "project_created",
        description: "Created new project: Restaurant Kitchen Ventilation System",
        metadata: JSON.stringify({ projectId: projects[2].id, projectName: projects[2].name, clientName: projects[2].clientName }),
        projectId: projects[2].id,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    // Project Status Updates
    prisma.activityLog.create({
      data: {
        action: "project_status_updated",
        description: "Project status changed from Pending to In Progress",
        metadata: JSON.stringify({ projectId: projects[0].id, oldStatus: "Pending", newStatus: "In Progress" }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    prisma.activityLog.create({
      data: {
        action: "project_status_updated",
        description: "Project status changed from In Progress to Completed",
        metadata: JSON.stringify({ projectId: projects[2].id, oldStatus: "In Progress", newStatus: "Completed" }),
        projectId: projects[2].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    // Workflow Stage Updates
    prisma.activityLog.create({
      data: {
        action: "workflow_stage_completed",
        description: "Site Survey stage completed for Downtown Office Building project",
        metadata: JSON.stringify({ projectId: projects[0].id, stageName: "Site Survey", completionDate: new Date() }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: technicianUser.id,
      },
    }),
    prisma.activityLog.create({
      data: {
        action: "workflow_stage_completed",
        description: "Heat Load Calculation stage completed for Downtown Office Building project",
        metadata: JSON.stringify({ projectId: projects[0].id, stageName: "Heat Load Calculation", completionDate: new Date() }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    // HVAC Calculation Logs
    prisma.activityLog.create({
      data: {
        action: "hvac_calculation_created",
        description: "HVAC calculation completed for Office Floor 1 - Open Plan",
        metadata: JSON.stringify({
          projectId: projects[0].id,
          spaceName: "Office Floor 1 - Open Plan",
          coolingLoad: 125000,
          heatingLoad: 85000,
          tonnage: 10.4
        }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    prisma.activityLog.create({
      data: {
        action: "hvac_calculation_created",
        description: "HVAC calculation completed for Kitchen - Cooking Area",
        metadata: JSON.stringify({
          projectId: projects[2].id,
          spaceName: "Kitchen - Cooking Area",
          coolingLoad: 180000,
          heatingLoad: 45000,
          tonnage: 15.0
        }),
        projectId: projects[2].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    // Invoice and Payment Logs
    prisma.activityLog.create({
      data: {
        action: "invoice_created",
        description: "Invoice INV-2024-001 created for Downtown Office Building project",
        metadata: JSON.stringify({ invoiceId: invoices[0].id, amount: 48600.00, projectId: projects[0].id }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    prisma.activityLog.create({
      data: {
        action: "invoice_paid",
        description: "Invoice INV-2024-001 marked as paid",
        metadata: JSON.stringify({ invoiceId: invoices[0].id, amount: 48600.00, paymentDate: new Date() }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    prisma.activityLog.create({
      data: {
        action: "invoice_sent",
        description: "Invoice INV-2024-002 sent to client",
        metadata: JSON.stringify({ invoiceId: invoices[1].id, amount: 13500.00, projectId: projects[1].id }),
        projectId: projects[1].id,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    // Purchase Order Logs
    prisma.activityLog.create({
      data: {
        action: "purchase_order_created",
        description: "Purchase order PO-2024-001 created for equipment",
        metadata: JSON.stringify({ purchaseOrderId: purchaseOrders[0].id, amount: 8500.00, supplier: "HVAC Parts Direct" }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    prisma.activityLog.create({
      data: {
        action: "purchase_order_delivered",
        description: "Purchase order PO-2024-001 delivered and received",
        metadata: JSON.stringify({ purchaseOrderId: purchaseOrders[0].id, deliveryDate: new Date() }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    // Task Completion Logs
    prisma.activityLog.create({
      data: {
        action: "task_completed",
        description: "Site survey task completed for Downtown Office Building",
        metadata: JSON.stringify({ taskId: task.id, taskTitle: "Complete site survey for downtown office", completionDate: new Date() }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: technicianUser.id,
      },
    }),
    // Project Budget Updates
    prisma.activityLog.create({
      data: {
        action: "project_budget_updated",
        description: "Project budget updated from ₹120,000 to ₹125,000",
        metadata: JSON.stringify({ projectId: projects[0].id, oldBudget: 120000, newBudget: 125000, reason: "Additional equipment requirements" }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    // Client Communication Logs
    prisma.activityLog.create({
      data: {
        action: "client_communication",
        description: "Client meeting scheduled for project review",
        metadata: JSON.stringify({ projectId: projects[0].id, clientName: "Metro Properties LLC", meetingDate: new Date() }),
        projectId: projects[0].id,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    prisma.activityLog.create({
      data: {
        action: "client_communication",
        description: "Client approved design changes for restaurant project",
        metadata: JSON.stringify({ projectId: projects[2].id, clientName: "Tony's Italian Restaurant", changeType: "Design approval" }),
        projectId: projects[2].id,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
  ])

  // Create User Activity Logs
  await Promise.all([
    prisma.userActivityLog.create({
      data: {
        userId: adminUser.id,
        action: "login",
        description: "User logged in successfully",
        ipAddress: "192.168.1.100",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        metadata: JSON.stringify({ loginMethod: "email" }),
      },
    }),
    prisma.userActivityLog.create({
      data: {
        userId: managerUser.id,
        action: "project_updated",
        description: "Updated project details",
        ipAddress: "192.168.1.101",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        metadata: JSON.stringify({ projectId: projects[0].id }),
      },
    }),
  ])

  // Create Notifications
  console.log("🔔 Creating notifications...")
  const notifications = await Promise.all([
    // Inventory Notifications
    prisma.notification.create({
      data: {
        title: "Low Stock Alert",
        message: "Central Air Conditioner - 3 Ton is running low on stock (5 units remaining)",
        type: "warning",
        isRead: false,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    prisma.notification.create({
      data: {
        title: "Critical Stock Alert",
        message: "Galvanized Steel Duct - 6 inch is critically low (25 units remaining, minimum: 100)",
        type: "error",
        isRead: false,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    // Invoice and Payment Notifications
    prisma.notification.create({
      data: {
        title: "Invoice Payment Received",
        message: "Payment received for Invoice INV-2024-001 (₹48,600.00)",
        type: "success",
        isRead: true,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    prisma.notification.create({
      data: {
        title: "Invoice Overdue",
        message: "Invoice INV-2024-002 is now 5 days overdue (₹13,500.00)",
        type: "warning",
        isRead: false,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    // Project Notifications
    prisma.notification.create({
      data: {
        title: "Project Milestone Reached",
        message: "Downtown Office Building HVAC Installation has reached the Equipment Procurement phase",
        type: "info",
        isRead: false,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    prisma.notification.create({
      data: {
        title: "Project Completed",
        message: "Restaurant Kitchen Ventilation System has been completed successfully",
        type: "success",
        isRead: true,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    prisma.notification.create({
      data: {
        title: "Project On Hold",
        message: "Shopping Center HVAC Maintenance project has been put on hold due to tenant negotiations",
        type: "warning",
        isRead: false,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    // Task Notifications
    prisma.notification.create({
      data: {
        title: "Task Overdue",
        message: "Site Survey - Execution task is 2 days overdue for Manufacturing Facility project",
        type: "warning",
        isRead: false,
        companyId: demoCompany.id,
        userId: technicianUser.id,
      },
    }),
    prisma.notification.create({
      data: {
        title: "Task Assigned",
        message: "You have been assigned to Heat Load Calculation - Planning task for Medical Clinic project",
        type: "info",
        isRead: false,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    // System Notifications
    prisma.notification.create({
      data: {
        title: "System Maintenance",
        message: "Scheduled system maintenance will occur tonight from 2 AM to 4 AM EST",
        type: "info",
        isRead: false,
        companyId: demoCompany.id,
      },
    }),
    prisma.notification.create({
      data: {
        title: "New Feature Available",
        message: "Advanced HVAC calculations module is now available for Professional and Enterprise plans",
        type: "info",
        isRead: true,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    // Purchase Order Notifications
    prisma.notification.create({
      data: {
        title: "Purchase Order Delivered",
        message: "Purchase order PO-2024-001 has been delivered and received",
        type: "success",
        isRead: true,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    prisma.notification.create({
      data: {
        title: "Purchase Order Delayed",
        message: "Purchase order PO-2024-002 delivery has been delayed by 3 days",
        type: "warning",
        isRead: false,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    // Client Communication Notifications
    prisma.notification.create({
      data: {
        title: "Client Meeting Scheduled",
        message: "Client meeting with Metro Properties LLC scheduled for tomorrow at 2 PM",
        type: "info",
        isRead: false,
        companyId: demoCompany.id,
        userId: adminUser.id,
      },
    }),
    prisma.notification.create({
      data: {
        title: "Client Feedback Received",
        message: "Client feedback received for Luxury Home HVAC Installation project",
        type: "info",
        isRead: false,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
    // Workflow Notifications
    prisma.notification.create({
      data: {
        title: "Workflow Stage Completed",
        message: "Site Survey stage completed for Downtown Office Building project",
        type: "success",
        isRead: true,
        companyId: demoCompany.id,
        userId: technicianUser.id,
      },
    }),
    prisma.notification.create({
      data: {
        title: "Workflow Stage Blocked",
        message: "Equipment Procurement stage is blocked due to supplier delays",
        type: "warning",
        isRead: false,
        companyId: demoCompany.id,
        userId: managerUser.id,
      },
    }),
  ])

  console.log("✅ Comprehensive seeding complete!")
  console.log(`
🔑 Login Accounts:
- Super Admin : admin@ductarchitect.com / password123
- Tenant Admin: demo@acmehvac.com      / password123  
- Manager     : manager@acmehvac.com    / password123
- Technician  : technician@acmehvac.com / password123
- User        : alkainfra@gmail.com     / password123
- Tech Owner  : owner@techflow.com      / password123

📊 Seeded Data Summary:
- 5 Subscription Plans (Free Trial, Free, Professional, Enterprise, Contractor Pro)
- 3 Companies (with different subscription plans)
- 6 Users (with notification and security settings)
- 4 System Features
- 4 System Settings
- 3 Suppliers
- 6 Inventory Items
- 8 Projects (diverse types: Commercial, Residential, Industrial, Healthcare, Educational)
- 2 Purchase Orders (with items)
- 2 Invoices (with detailed line items)
- 4 Duct Projects with comprehensive HVAC Calculations
- 5 HVAC Calculations (Office, Restaurant, Manufacturing, Residential)
- 3 Duct Calculations (Office, Restaurant, Manufacturing)
- 96 Workflow Stages (12 stages × 8 projects)
- 288 Workflow Tasks (3 tasks × 96 stages)
- 20+ Activity Logs (project lifecycle, invoices, tasks, communications)
- 20+ Notifications (inventory, projects, tasks, system alerts)
- Tasks, Work Logs, and User Activity Logs

🎯 All data is properly related and includes realistic business scenarios!
📈 Projects span different industries and complexity levels
🔄 Workflow stages match the predefined API structure
📋 Comprehensive task assignments and progress tracking
💰 Realistic financial data with invoices and purchase orders
🔧 Detailed HVAC calculations for different building types
📊 Rich activity logs showing project progression
🔔 Diverse notification types for different business scenarios
💳 Complete subscription plan structure for different business needs
  `)
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

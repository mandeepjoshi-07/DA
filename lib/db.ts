import { PrismaClient } from "@prisma/client"


const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['error', 'warn'],
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

// Helper functions
export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    include: { company: true },
  })
}

export async function findUserByPhone(phone: string) {
  return prisma.user.findFirst({
    where: { phone },
    include: { company: true },
  })
}

export async function findUserById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    include: { company: true },
  })
}

export async function createUser(userData: {
  email: string
  password: string
  firstName: string
  lastName: string
  companyId?: string
  role?: string
  phone?: string
  emailVerified?: boolean
}) {
  return prisma.user.create({
    data: {
      email: userData.email,
      password: userData.password,
      firstName: userData.firstName,
      lastName: userData.lastName,
      companyId: userData.companyId,
      role: userData.role ?? 'user',
      phone: userData.phone,
      emailVerified: userData.emailVerified ?? false,
      isActive: false,
    },
    include: { company: true },
  })
}

export async function createCompany(companyData: {
  name: string
  email: string
  phone?: string
  address?: string
  website?: string
  subscriptionPlan?: string
  planId?: string | null
  status?: string
  currency?: string
  language?: string
  timezone?: string
  dateFormat?: string
}) {
  const data: any = {
    name: companyData.name,
    email: companyData.email,
    phone: companyData.phone,
    address: companyData.address,
    website: companyData.website,
    subscriptionPlan: companyData.subscriptionPlan ?? 'Free',
    status: companyData.status ?? 'Active',
    currency: companyData.currency ?? 'USD',
    language: companyData.language ?? 'en',
    timezone: companyData.timezone ?? 'America/New_York',
    dateFormat: companyData.dateFormat ?? 'MM/DD/YYYY',
  }

  if (companyData.planId !== undefined) {
    data.planId = companyData.planId
  }

  return prisma.company.create({ data })
}

export async function updateUserLastLogin(userId: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { lastLogin: new Date() },
  })
}

export async function getUserWithCompany(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: { company: true },
  })
}

export async function getCompanyRolePermissions(roleSlug: string, companyId: string) {
  try {
    // We use any because HrmsRole might not be in the generated types yet
    const role: any = await (prisma as any).hrmsRole.findUnique({
      where: {
        slug_companyId: {
          slug: roleSlug,
          companyId: companyId
        }
      }
    });

    if (role?.defaultPermissions) {
      return Array.isArray(role.defaultPermissions) 
        ? role.defaultPermissions 
        : JSON.parse(role.defaultPermissions as string);
    }
    return null;
  } catch (error) {
    // console.error("Error fetching role permissions:", error);
    return null;
  }
}

export const db = prisma

// HRMS models — typed as any until `npx prisma generate` is run
// Run: npx prisma generate  (in a new terminal)
export const prismaHrms = prisma as any

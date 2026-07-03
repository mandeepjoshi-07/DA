import { prisma } from "@/lib/db"
import { SystemSettingKeys, PLAN_CONSTANTS } from "@/lib/constants/plan-constants"

/**
 * Get system setting value by key with fallback to default
 */
export async function getSystemSetting(key: string, defaultValue: string): Promise<string> {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key }
    })
    return setting?.value || defaultValue
  } catch (error) {
    console.error(`Error fetching system setting ${key}:`, error)
    return defaultValue
  }
}

/**
 * Set system setting value
 */
export async function setSystemSetting(key: string, value: string, description?: string): Promise<void> {
  try {
    await prisma.systemSetting.upsert({
      where: { key },
      update: { 
        value,
        updatedAt: new Date()
      },
      create: { 
        key, 
        value,
        description,
        category: "plan_configuration"
      }
    })
  } catch (error) {
    console.error(`Error setting system setting ${key}:`, error)
    throw error
  }
}

/**
 * Get Basic Plan free trial duration in months (configurable by Super Admin)
 */
export async function getBasicPlanFreeMonths(): Promise<number> {
  const value = await getSystemSetting(
    SystemSettingKeys.BASIC_PLAN_FREE_MONTHS, 
    PLAN_CONSTANTS.DEFAULT_BASIC_FREE_MONTHS.toString()
  )
  const parsed = parseInt(value, 10)
  return isNaN(parsed) ? PLAN_CONSTANTS.DEFAULT_BASIC_FREE_MONTHS : parsed
}

/**
 * Set Basic Plan free trial duration in months
 */
export async function setBasicPlanFreeMonths(months: number): Promise<void> {
  await setSystemSetting(
    SystemSettingKeys.BASIC_PLAN_FREE_MONTHS,
    months.toString(),
    `Basic Plan free trial duration in months`
  )
}

/**
 * Get Basic Plan free trial duration in days (0 = not set, use months instead)
 */
export async function getBasicPlanFreeTrialDays(): Promise<number> {
  const value = await getSystemSetting(SystemSettingKeys.BASIC_PLAN_FREE_TRIAL_DAYS, '0')
  const parsed = parseInt(value, 10)
  return isNaN(parsed) ? 0 : parsed
}

/**
 * Set Basic Plan free trial duration in days
 */
export async function setBasicPlanFreeTrialDays(days: number): Promise<void> {
  await setSystemSetting(
    SystemSettingKeys.BASIC_PLAN_FREE_TRIAL_DAYS,
    days.toString(),
    `Basic Plan free trial duration in days`
  )
}

/**
 * Initialize default system settings if they don't exist
 */
export async function initializeSystemSettings(): Promise<void> {
  const defaultSettings = [
    {
      key: SystemSettingKeys.BASIC_PLAN_FREE_MONTHS,
      value: PLAN_CONSTANTS.DEFAULT_BASIC_FREE_MONTHS.toString(),
      description: "Basic Plan free trial duration in months",
      category: "plan_configuration"
    },
    {
      key: SystemSettingKeys.BASIC_PLAN_PRICE_MONTHLY,
      value: "29.99",
      description: "Basic Plan monthly price in USD",
      category: "plan_configuration"
    },
    {
      key: SystemSettingKeys.BASIC_PLAN_PRICE_YEARLY,
      value: "299.99",
      description: "Basic Plan yearly price in USD",
      category: "plan_configuration"
    }
  ]

  for (const setting of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting
    })
  }
}
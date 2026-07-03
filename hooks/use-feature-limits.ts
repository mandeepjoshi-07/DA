import { useRouter } from 'next/navigation'
import { FeatureModule } from '@/lib/enums/feature-module'
import { useFeatureLimits as useFeatureLimitsContext } from '@/contexts/FeatureLimitsContext'

export function useFeatureLimits() {
  const context = useFeatureLimitsContext()
  const router = useRouter()

  const showUpgradeModal = (module: string) => {
    // For now, we'll redirect directly to billing page
    // In a real implementation, you might want to show a modal first
    router.push('/billing')
  }

  // Enhanced canCreate function that handles real-time current counts
  const canCreateWithCurrentCount = async (module: FeatureModule, currentCount: number) => {
    return await context.canCreate(module, currentCount)
  }

  // Get remaining count with current count
  const getRemainingCountWithCurrent = async (module: FeatureModule, currentCount: number) => {
    return await context.getRemainingCount(module, currentCount)
  }

  // Check if user can create based on current stored count
  const canCreateNow = async (module: FeatureModule) => {
    return await context.canCreate(module)
  }

  // Get usage percentage
  const getUsagePercentage = async (module: FeatureModule, currentCount?: number) => {
    const limit = await context.getLimit(module)
    if (!limit) return 0
    
    const actualCurrentCount = currentCount !== undefined ? currentCount : await context.getCurrentCount(module)
    return Math.min(100, (actualCurrentCount / limit) * 100)
  }

  // Check if approaching limit (80% or more)
  const isApproachingLimit = async (module: FeatureModule, currentCount?: number) => {
    const percentage = await getUsagePercentage(module, currentCount)
    return percentage >= 80
  }

  // Check if at limit
  const isAtLimit = async (module: FeatureModule, currentCount?: number) => {
    const percentage = await getUsagePercentage(module, currentCount)
    return percentage >= 100
  }

  return {
    ...context,
    showUpgradeModal,
    canCreateWithCurrentCount,
    getRemainingCountWithCurrent,
    canCreateNow,
    getUsagePercentage,
    isApproachingLimit,
    isAtLimit,
    // Sync versions for backward compatibility
    canCreate: context.canCreate,
    getRemainingCount: context.getRemainingCountSync,
    getLimit: context.getLimitSync,
    getCurrentCount: context.getCurrentCountSync
  }
}

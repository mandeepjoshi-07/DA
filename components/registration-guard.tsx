import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'

interface RegistrationGuardProps {
  children: React.ReactNode
}

export function RegistrationGuard({ children }: RegistrationGuardProps) {
  const { user, loading }:any = useAuth()
  const router = useRouter()
  const [isChecking, setIsChecking] = useState(true)

  useEffect(() => {
    if (loading) return

    const checkRegistrationStatus = async () => {
      if (!user && !loading) {
        router.push('/auth/login')
        return
      }

      try {

        const normalizedRole = user.role?.toLowerCase() || ''
        if(normalizedRole === 'superadmin' || normalizedRole === 'super_admin' || normalizedRole === 'super-admin'){
          router.push('/super-admin/dashboard')
          return
        }

        if(normalizedRole === 'blogger'){
          router.push('/blogger/blogs')
          return
        }

        if(normalizedRole === 'worker'){
          router.push('/workers/dashboard')
          return
        }

        // Check if user is not active - redirect to pricing
        if (!user.isActive) {
          router.push('/pricing')
          return
        }

        // Check if user is active but onboarding is not completed - redirect to onboarding
        if (user?.isActive && user?.company && !user?.company?.onboardingCompleted) {
          router.push('/onboarding')
          return
        }

        // User is active and onboarding is completed - allow access
        setIsChecking(false)
      } catch (error) {
        console.error('Error checking registration status:', error)
        setIsChecking(false)
      }
    }

    checkRegistrationStatus()
  }, [user, loading, router])

  if (loading || isChecking) {
    return null
  }

  return <>{children}</>
}

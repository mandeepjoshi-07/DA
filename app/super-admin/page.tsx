"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Crown, ArrowRight } from "lucide-react"

export default function SuperAdminRootPage() {
  const router = useRouter()

  useEffect(() => {
    // Redirect to super-admin dashboard
    router.replace('/super-admin/dashboard')
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-6 text-center">
          <Crown className="h-12 w-12 text-amber-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Super Admin Portal</h2>
          <p className="text-muted-foreground mb-4">
            Redirecting you to the Super Admin Dashboard...
          </p>
          <Button 
            onClick={() => router.push('/super-admin/dashboard')} 
            className="w-full"
          >
            Go to Dashboard
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Shield } from "lucide-react"
import { useSuperAdmin } from "@/hooks/use-super-admin"

interface SuperAdminRouteGuardProps {
  children: React.ReactNode
}

export function SuperAdminRouteGuard({ children }: SuperAdminRouteGuardProps) {
  const { loading, isAuthorized } = useSuperAdmin()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // if (!isAuthorized) {
  //   return (
  //     <div className="min-h-screen flex items-center justify-center p-4">
  //       <Card className="w-full max-w-md">
  //         <CardContent className="p-6 text-center">
  //           <Shield className="h-12 w-12 text-red-500 mx-auto mb-4" />
  //           <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
  //           <p className="text-muted-foreground mb-4">
  //             You don't have permission to access the Super Admin area.
  //           </p>
  //           <div className="space-y-2">
  //             <Button 
  //               onClick={() => window.location.href = '/dashboard'} 
  //               className="w-full"
  //             >
  //               Go to Dashboard
  //             </Button>
  //             <Button 
  //               variant="outline" 
  //               onClick={() => window.location.href = '/auth/login'} 
  //               className="w-full"
  //             >
  //               Sign In
  //             </Button>
  //           </div>
  //         </CardContent>
  //       </Card>
  //     </div>
  //   )
  // }

  return <>{children}</>
}

"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

// Departments have been replaced by HRMS Roles
export default function DepartmentsRedirect() {
  const router = useRouter()
  useEffect(() => { router.replace("/hrms/roles") }, [router])
  return (
    <div className="p-6 text-center text-muted-foreground">
      Redirecting to Roles...
    </div>
  )
}

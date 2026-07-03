"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Bell, Loader2 } from "lucide-react"
import { toast } from "sonner"
import api from "@/lib/axios"

interface NotificationTestButtonProps {
  className?: string
}

export function NotificationTestButton({ className }: NotificationTestButtonProps) {
  const [loading, setLoading] = useState(false)

  const createTestNotifications = async () => {
    setLoading(true)
    try {
      const response = await api.post("/api/test-notifications", {
        type: "all"
      })

      const data = response.data

      if (data.success) {
        toast.success(`Test Notifications Created - Successfully created ${data.data.created} test notifications`)
      } else {
        toast.error(data.error || "Failed to create test notifications")
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || "Failed to create test notifications"
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      onClick={createTestNotifications}
      disabled={loading}
      variant="outline"
      size="sm"
      className={className}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
      ) : (
        <Bell className="h-4 w-4 mr-2" />
      )}
      {loading ? "Creating..." : "Test Notifications"}
    </Button>
  )
}

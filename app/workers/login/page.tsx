"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { PasswordInput } from "@/components/ui/password-input"
import { Loader2, Bell, BellOff } from "lucide-react"
import { useNotifications } from "@/hooks/use-notifications"

export default function WorkerLoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [notificationEnabled, setNotificationEnabled] = useState(false)
  const router = useRouter()
  const { initialize, requestPermission, saveTokenToServer, isSupported, permission } = useNotifications()

  // Initialize notifications on component mount
  useEffect(() => {
    if (isSupported) {
      initialize().then((success) => {
        setNotificationEnabled(success)
      })
    }
  }, [isSupported, initialize])

  // Save FCM token when permission is granted
  useEffect(() => {
    if (permission === 'granted' && isSupported) {
      // Get the current user from localStorage if available
      const token = localStorage.getItem("workerToken")
      if (token) {
        // Try to get user info and save FCM token
        const saveTokenForLoggedInUser = async () => {
          try {
            const response = await fetch("/api/workers/auth/me", {
              headers: { Authorization: `Bearer ${token}` }
            })
            
            if (response.ok) {
              const userData = await response.json()
              if (userData.data?.user?.id) {
                const success = await saveTokenToServer(userData.data.user.id, token)
                if (success) {
                  console.log('FCM token saved for logged-in user')
                }
              }
            }
          } catch (error) {
            console.error('Failed to save FCM token for logged-in user:', error)
          }
        }
        
        saveTokenForLoggedInUser()
      }
    }
  }, [permission, isSupported, saveTokenToServer])

  const handleNotificationToggle = async () => {
    if (permission === 'granted') {
      setNotificationEnabled(false)
    } else {
      const success = await requestPermission()
      setNotificationEnabled(success)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      const response = await fetch("/api/workers/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      })

      const data = await response.json()

      if (data.success) {
        // Store token in localStorage
        localStorage.setItem("workerToken", data.data.token)
        
        // Save FCM token if permission is granted and user ID is available
        if (permission === 'granted' && data.data.user?.id) {
          // Try to save FCM token with retry mechanism
          const saveTokenWithRetry = async (retries = 3) => {
            for (let i = 0; i < retries; i++) {
              try {
                const success = await saveTokenToServer(data.data.user.id, data.data.token)
                if (success) {
                  console.log('FCM token saved successfully')
                  return true
                }
              } catch (error) {
                console.error(`Failed to save FCM token (attempt ${i + 1}):`, error)
              }
              
              // Wait 1 second before retry
              if (i < retries - 1) {
                await new Promise(resolve => setTimeout(resolve, 1000))
              }
            }
            return false
          }
          
          // Don't block login if FCM token save fails
          saveTokenWithRetry().catch(error => {
            console.error('Failed to save FCM token after retries:', error)
          })
        }
        
        router.push("/workers/dashboard")
      } else {
        setError(data.error || "Login failed")
      }
    } catch (err: any) {
      console.error("Associate login error:", err)
      
      // Provide more specific error messages
      if (err.response?.status === 401) {
        setError("Invalid email or password. Please check your credentials and try again.")
      } else if (err.response?.status === 400) {
        setError(err.response?.data?.message || "Invalid request. Please check your input and try again.")
      } else if (err.response?.status >= 500) {
        setError("Server error. Please try again later.")
      } else {
        setError("Network error. Please try again.")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            Associate Portal
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Sign in to your associate account
          </p>
        </div>
        
        <Card>
          <CardHeader>
            <CardTitle>Associate Login</CardTitle>
            <CardDescription>
              Enter your credentials to access the associate portal
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="Enter your email"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <PasswordInput
                  id="password"
                  value={password}
                  onValueChange={setPassword}
                  placeholder="Enter your password"
                  showPasswordToggle={true}
                />
              </div>
              
              {/* Notification Permission Toggle */}
              {isSupported && (
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="flex items-center space-x-2">
                    {permission === 'granted' ? (
                      <Bell className="h-5 w-5 text-blue-600" />
                    ) : (
                      <BellOff className="h-5 w-5 text-gray-400" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-blue-900">
                        Push Notifications
                      </p>
                      <p className="text-xs text-blue-700">
                        {permission === 'granted' 
                          ? 'Enabled - You\'ll receive project updates'
                          : 'Enable to receive project assignments and updates'
                        }
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant={permission === 'granted' ? 'default' : 'outline'}
                    size="sm"
                    onClick={handleNotificationToggle}
                    disabled={loading}
                  >
                    {permission === 'granted' ? 'Enabled' : 'Enable'}
                  </Button>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>

            <div className="mt-6 space-y-3">
              <div className="text-center">
                <a 
                  href="/workers/forgot-password" 
                  className="text-sm text-blue-600 hover:underline"
                >
                  Forgot your password?
                </a>
              </div>
              
              <div className="text-center">
                <p className="text-sm text-gray-600">
                  Not an Associate?{" "}
                  <a href="/auth/login" className="text-blue-600 hover:underline">
                    Main Login
                  </a>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Switch } from "@/components/ui/switch"
import { 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  Calendar,
  Save,
  Loader2,
  CheckCircle,
  AlertCircle,
  Camera,
  Pin,
  Clock,
  Star,
  Settings,
  Sun,
  Bell,
  Navigation,
  X,
  Lock,
  Eye,
  EyeOff
} from "lucide-react"
import { toast } from "sonner"
import WorkerNav from "../components/worker-nav"
import { useFormatting } from "@/lib/hooks/use-formatting"

interface UserProfile {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  isActive: boolean
  lastLogin: string | null
  createdAt: string
  updatedAt: string
  profilePicture: string | null
  company: {
    id: string
    name: string
    address: string
    city: string
    state: string
    zipCode: string
  } | null
}

interface ActivityStats {
  completedProjects: number
  totalHours: number
  successRate: number
  clientRating: number
}

export default function WorkerProfilePage() {
  const { formatDateTime } = useFormatting()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [activityStats, setActivityStats] = useState<ActivityStats>({
    completedProjects: 0,
    totalHours: 0,
    successRate: 0,
    clientRating: 0
  })
  const [settings, setSettings] = useState({
    darkMode: false,
    pushNotifications: true,
    locationServices: true
  })
  const [loadingStats, setLoadingStats] = useState(false)
  const [loadingSettings, setLoadingSettings] = useState(false)
  const [showImagePreview, setShowImagePreview] = useState(false)
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleLogout = () => {
    const token = localStorage.getItem("workerToken")
    fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).catch(() => {})
    localStorage.removeItem("workerToken")
    router.push("/workers/login")
  }

  // Editable fields
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  
  // Password change fields
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState("")
  const [passwordSuccess, setPasswordSuccess] = useState("")

  useEffect(() => {
    const token = localStorage.getItem("workerToken")
    if (!token) {
      router.push("/workers/login")
      return
    }

    fetchProfile()
    fetchActivityStats()
    fetchSettings()
  }, [router])

  const fetchProfile = async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem("workerToken")
      
      const response = await fetch("/api/workers/profile", {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        setUser(data.data.user)
        setFirstName(data.data.user.firstName)
        setLastName(data.data.user.lastName)
      } else {
        if (response.status === 401) {
          localStorage.removeItem("workerToken")
          router.push("/workers/login")
        } else {
          toast.error("Failed to load profile")
        }
      }
    } catch (error) {
      console.error("Error fetching profile:", error)
      toast.error("Failed to load profile")
    } finally {
      setLoading(false)
    }
  }

  const handleProfilePictureUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setUploading(true)
    setError("")

    try {
      const token = localStorage.getItem("workerToken")
      const formData = new FormData()
      formData.append('profilePicture', file)

      const response = await fetch("/api/workers/profile/picture", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      })

      const data = await response.json()

      if (data.success) {
        setUser(data.data.user)
        toast.success("Profile picture updated successfully!")
      } else {
        setError(data.error || "Failed to upload profile picture")
        toast.error(data.error || "Failed to upload profile picture")
      }
    } catch (error) {
      console.error("Error uploading profile picture:", error)
      setError("Failed to upload profile picture")
      toast.error("Failed to upload profile picture")
    } finally {
      setUploading(false)
    }
  }

  const handleRemoveProfilePicture = async () => {
    setUploading(true)
    setError("")

    try {
      const token = localStorage.getItem("workerToken")

      const response = await fetch("/api/workers/profile/picture", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      })

      const data = await response.json()

      if (data.success) {
        setUser(data.data.user)
        toast.success("Profile picture removed successfully!")
      } else {
        setError(data.error || "Failed to remove profile picture")
        toast.error(data.error || "Failed to remove profile picture")
      }
    } catch (error) {
      console.error("Error removing profile picture:", error)
      setError("Failed to remove profile picture")
      toast.error("Failed to remove profile picture")
    } finally {
      setUploading(false)
    }
  }

  const fetchActivityStats = async () => {
    try {
      setLoadingStats(true)
      const token = localStorage.getItem("workerToken")
      
      const response = await fetch("/api/workers/profile/stats", {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        setActivityStats(data.data)
      } else {
        console.error("Failed to fetch activity stats")
      }
    } catch (error) {
      console.error("Error fetching activity stats:", error)
    } finally {
      setLoadingStats(false)
    }
  }

  const fetchSettings = async () => {
    try {
      setLoadingSettings(true)
      const token = localStorage.getItem("workerToken")
      
      // Try to get from localStorage first as fallback
      const localSettings = localStorage.getItem("workerSettings")
      if (localSettings) {
        const parsedSettings = JSON.parse(localSettings)
        setSettings(parsedSettings)
      }
      
      const response = await fetch("/api/workers/profile/settings", {
        headers: { Authorization: `Bearer ${token}` },
      })
      
      if (response.ok) {
        const data = await response.json()
        setSettings(data.data)
        // Also save to localStorage as backup
        localStorage.setItem("workerSettings", JSON.stringify(data.data))
      } else {
        console.error("Failed to fetch settings")
        // Use localStorage fallback if API fails
        if (localSettings) {
          const parsedSettings = JSON.parse(localSettings)
          setSettings(parsedSettings)
        }
      }
    } catch (error) {
      console.error("Error fetching settings:", error)
      // Use localStorage fallback if API fails
      const localSettings = localStorage.getItem("workerSettings")
      if (localSettings) {
        const parsedSettings = JSON.parse(localSettings)
        setSettings(parsedSettings)
      }
    } finally {
      setLoadingSettings(false)
    }
  }

  const updateSettings = async (newSettings: typeof settings) => {
    try {
      setLoadingSettings(true)
      console.log("Updating settings:", newSettings)
      
      const token = localStorage.getItem("workerToken")
      
      const response = await fetch("/api/workers/profile/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newSettings),
      })

      const data = await response.json()
      console.log("Settings API response:", data)

      if (data.success) {
        console.log("Setting new settings state:", data.data)
        setSettings(data.data)
        // Also save to localStorage as backup
        localStorage.setItem("workerSettings", JSON.stringify(data.data))
        toast.success("Settings updated successfully!")
      } else {
        console.error("Settings update failed:", data.error)
        // Still update local state and localStorage even if API fails
        setSettings(newSettings)
        localStorage.setItem("workerSettings", JSON.stringify(newSettings))
        toast.success("Settings updated locally!")
      }
    } catch (error) {
      console.error("Error updating settings:", error)
      // Still update local state and localStorage even if API fails
      setSettings(newSettings)
      localStorage.setItem("workerSettings", JSON.stringify(newSettings))
      toast.success("Settings updated locally!")
    } finally {
      setLoadingSettings(false)
    }
  }

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
  }

  const handleSave = async () => {
    if (!user) return

    setSaving(true)
    setError("")
    setSuccess("")

    try {
      const token = localStorage.getItem("workerToken")
      
      const response = await fetch("/api/workers/profile/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          firstName,
          lastName,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setUser(data.data.user)
        setSuccess("Profile updated successfully!")
        toast.success("Profile updated successfully!")
      } else {
        setError(data.error || "Failed to update profile")
        toast.error(data.error || "Failed to update profile")
      }
    } catch (error) {
      console.error("Error updating profile:", error)
      setError("Failed to update profile")
      toast.error("Failed to update profile")
    } finally {
      setSaving(false)
    }
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Never"
    return formatDateTime(dateString)
  }

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("All fields are required")
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match")
      return
    }

    if (newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters long")
      return
    }

    setChangingPassword(true)
    setPasswordError("")
    setPasswordSuccess("")

    try {
      const token = localStorage.getItem("workerToken")
      
      const response = await fetch("/api/workers/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setPasswordSuccess("Password changed successfully!")
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
        setShowPasswordForm(false)
        toast.success("Password changed successfully!")
      } else {
        if (data.details && Array.isArray(data.details)) {
          setPasswordError(data.details.map((d: any) => d.message).join(", "))
        } else {
          setPasswordError(data.error || "Failed to change password")
        }
        toast.error(data.error || "Failed to change password")
      }
    } catch (error) {
      console.error("Error changing password:", error)
      setPasswordError("Failed to change password")
      toast.error("Failed to change password")
    } finally {
      setChangingPassword(false)
    }
  }

  const resetPasswordForm = () => {
    setCurrentPassword("")
    setNewPassword("")
    setConfirmPassword("")
    setPasswordError("")
    setPasswordSuccess("")
    setShowPasswordForm(false)
  }

  const validatePassword = (password: string) => {
    const minLength = password.length >= 8
    const hasUppercase = /[A-Z]/.test(password)
    const hasLowercase = /[a-z]/.test(password)
    const hasNumber = /\d/.test(password)
    const hasSpecialChar = /[@$!%*?&]/.test(password)
    
    return {
      minLength,
      hasUppercase,
      hasLowercase,
      hasNumber,
      hasSpecialChar,
      isValid: minLength && hasUppercase && hasLowercase && hasNumber && hasSpecialChar
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading profile...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-8 w-8 text-red-500 mx-auto mb-4" />
          <p className="text-gray-600">Failed to load profile</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <WorkerNav user={user} onLogout={handleLogout} />
      
      {/* Main Content */}
      <div className="lg:ml-64 pt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Profile</h1>
          </div>

          <div className="max-w-4xl">
            <div className="space-y-6">
              {/* Profile Card */}
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-start space-x-6">
                    {/* Profile Picture */}
                    <div className="relative group">
                      <div 
                        className="w-24 h-24 bg-blue-500 rounded-full flex items-center justify-center text-white text-2xl font-bold overflow-hidden cursor-pointer hover:ring-2 hover:ring-blue-300 transition-all"
                        onClick={() => user.profilePicture && setShowImagePreview(true)}
                        title={user.profilePicture ? "Click to preview" : "No profile picture"}
                      >
                        {user.profilePicture ? (
                          <img
                            src={user.profilePicture}
                            alt={`${user.firstName} ${user.lastName}`}
                            className="w-full h-full rounded-full object-cover"
                            onError={(e) => {
                              // Fallback to initials if image fails to load
                              e.currentTarget.style.display = 'none'
                              e.currentTarget.nextElementSibling?.classList.remove('hidden')
                            }}
                          />
                        ) : null}
                        <div className={`w-full h-full rounded-full flex items-center justify-center text-white text-2xl font-bold ${user.profilePicture ? 'hidden' : ''}`}>
                          {getInitials(user.firstName, user.lastName)}
                        </div>
                      </div>
                      
                      {/* Upload Button */}
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="absolute -bottom-1 -right-1 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white hover:bg-blue-700 transition-colors shadow-lg"
                        title="Change profile picture"
                      >
                        {uploading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Camera className="h-4 w-4" />
                        )}
                      </button>

                      {/* Remove Button (only show if profile picture exists) */}
                      {user.profilePicture && (
                        <button
                          onClick={handleRemoveProfilePicture}
                          disabled={uploading}
                          className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white hover:bg-red-600 transition-colors shadow-lg opacity-0 group-hover:opacity-100"
                          title="Remove profile picture"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePictureUpload}
                        className="hidden"
                      />
                    </div>

                    {/* User Info */}
                    <div className="flex-1">
                      <h2 className="text-2xl font-bold text-gray-900">
                        {user.firstName} {user.lastName}
                      </h2>
                      <p className="text-gray-600 mb-4 capitalize">{user.role.replace('_', ' ')}</p>
                      
                      {/* Stats */}
                      <div className="flex items-center space-x-6">
                        <div className="flex items-center space-x-2">
                          <Pin className="h-4 w-4 text-gray-400" />
                          <span className="text-sm text-gray-600">{activityStats.completedProjects} projects</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Clock className="h-4 w-4 text-gray-400" />
                          <span className="text-sm text-gray-600">{activityStats.totalHours}h logged</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Personal Information Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Personal Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {error && (
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}

                  {success && (
                    <Alert>
                      <CheckCircle className="h-4 w-4" />
                      <AlertDescription>{success}</AlertDescription>
                    </Alert>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="firstName">Full Name</Label>
                      <Input
                        id="firstName"
                        value={`${firstName} ${lastName}`}
                        onChange={(e) => {
                          const names = e.target.value.split(' ')
                          setFirstName(names[0] || '')
                          setLastName(names.slice(1).join(' ') || '')
                        }}
                        placeholder="Enter your full name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        value={user.email}
                        disabled
                        className="bg-gray-50"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end space-x-3">
                    <Button variant="outline" onClick={() => {
                      setFirstName(user.firstName)
                      setLastName(user.lastName)
                    }}>
                      Cancel
                    </Button>
                    <Button onClick={handleSave} disabled={saving}>
                      {saving ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="mr-2 h-4 w-4" />
                          Save Changes
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Change Password Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Lock className="h-5 w-5 mr-2" />
                    Change Password
                  </CardTitle>
                  <CardDescription>
                    Update your password to keep your account secure
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {passwordError && (
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>{passwordError}</AlertDescription>
                    </Alert>
                  )}

                  {passwordSuccess && (
                    <Alert>
                      <CheckCircle className="h-4 w-4" />
                      <AlertDescription>{passwordSuccess}</AlertDescription>
                    </Alert>
                  )}

                  {!showPasswordForm ? (
                    <div className="text-center py-4">
                      <Button
                        onClick={() => setShowPasswordForm(true)}
                        variant="outline"
                        className="w-full sm:w-auto"
                      >
                        <Lock className="h-4 w-4 mr-2" />
                        Change Password
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="currentPassword">Current Password</Label>
                        <div className="relative">
                          <Input
                            id="currentPassword"
                            type={showCurrentPassword ? "text" : "password"}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="Enter current password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          >
                            {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="newPassword">New Password</Label>
                        <div className="relative">
                          <Input
                            id="newPassword"
                            type={showNewPassword ? "text" : "password"}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Enter new password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          >
                            {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        {newPassword && (
                          <div className="mt-2 space-y-1">
                            <div className="text-sm text-gray-600">Password requirements:</div>
                            <div className="space-y-1">
                              {(() => {
                                const validation = validatePassword(newPassword)
                                return (
                                  <>
                                    <div className={`flex items-center text-xs ${validation.minLength ? 'text-green-600' : 'text-red-600'}`}>
                                      <div className={`w-2 h-2 rounded-full mr-2 ${validation.minLength ? 'bg-green-500' : 'bg-red-500'}`} />
                                      At least 8 characters
                                    </div>
                                    <div className={`flex items-center text-xs ${validation.hasUppercase ? 'text-green-600' : 'text-red-600'}`}>
                                      <div className={`w-2 h-2 rounded-full mr-2 ${validation.hasUppercase ? 'bg-green-500' : 'bg-red-500'}`} />
                                      One uppercase letter
                                    </div>
                                    <div className={`flex items-center text-xs ${validation.hasLowercase ? 'text-green-600' : 'text-red-600'}`}>
                                      <div className={`w-2 h-2 rounded-full mr-2 ${validation.hasLowercase ? 'bg-green-500' : 'bg-red-500'}`} />
                                      One lowercase letter
                                    </div>
                                    <div className={`flex items-center text-xs ${validation.hasNumber ? 'text-green-600' : 'text-red-600'}`}>
                                      <div className={`w-2 h-2 rounded-full mr-2 ${validation.hasNumber ? 'bg-green-500' : 'bg-red-500'}`} />
                                      One number
                                    </div>
                                    <div className={`flex items-center text-xs ${validation.hasSpecialChar ? 'text-green-600' : 'text-red-600'}`}>
                                      <div className={`w-2 h-2 rounded-full mr-2 ${validation.hasSpecialChar ? 'bg-green-500' : 'bg-red-500'}`} />
                                      One special character (@$!%*?&)
                                    </div>
                                  </>
                                )
                              })()}
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        <Label htmlFor="confirmPassword">Confirm New Password</Label>
                        <div className="relative">
                          <Input
                            id="confirmPassword"
                            type={showConfirmPassword ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Confirm new password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          >
                            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        {confirmPassword && newPassword !== confirmPassword && (
                          <div className="text-sm text-red-600 mt-1">Passwords do not match</div>
                        )}
                      </div>

                      <div className="flex justify-end space-x-3">
                        <Button variant="outline" onClick={resetPasswordForm}>
                          Cancel
                        </Button>
                        <Button 
                          onClick={handleChangePassword} 
                          disabled={changingPassword || !currentPassword || !newPassword || !confirmPassword || newPassword !== confirmPassword}
                        >
                          {changingPassword ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Changing...
                            </>
                          ) : (
                            <>
                              <Lock className="mr-2 h-4 w-4" />
                              Change Password
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Activity Summary Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Activity Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingStats ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin mr-2" />
                      <span>Loading statistics...</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-blue-50 p-4 rounded-lg text-center">
                        <div className="text-3xl font-bold text-blue-600 mb-1">
                          {activityStats.completedProjects}
                        </div>
                        <div className="text-sm text-gray-600">Completed Projects</div>
                      </div>
                      <div className="bg-green-50 p-4 rounded-lg text-center">
                        <div className="text-3xl font-bold text-green-600 mb-1">
                          {activityStats.totalHours}h
                        </div>
                        <div className="text-sm text-gray-600">Total Hours</div>
                      </div>
                      <div className="bg-orange-50 p-4 rounded-lg text-center">
                        <div className="text-3xl font-bold text-orange-600 mb-1">
                          {activityStats.successRate}%
                        </div>
                        <div className="text-sm text-gray-600">Success Rate</div>
                      </div>
                      <div className="bg-purple-50 p-4 rounded-lg text-center">
                        <div className="text-3xl font-bold text-purple-600 mb-1">
                          {activityStats.clientRating}★
                        </div>
                        <div className="text-sm text-gray-600">Client Rating</div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Settings Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Settings className="h-5 w-5 mr-2" />
                    Settings
                  </CardTitle>
                 
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Sun className="h-5 w-5 text-gray-400" />
                      <span>Dark Mode</span>
                    </div>
                    <Switch
                      checked={settings.darkMode}
                      onCheckedChange={(checked) => {
                        console.log("Dark mode toggle clicked:", checked)
                        updateSettings({ ...settings, darkMode: checked })
                      }}
                      disabled={loadingSettings}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Bell className="h-5 w-5 text-gray-400" />
                      <span>Push Notifications</span>
                    </div>
                    <Switch
                      checked={settings.pushNotifications}
                      onCheckedChange={(checked) => {
                        console.log("Push notifications toggle clicked:", checked)
                        updateSettings({ ...settings, pushNotifications: checked })
                      }}
                      disabled={loadingSettings}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Navigation className="h-5 w-5 text-gray-400" />
                      <span>Location Services</span>
                    </div>
                    <Switch
                      checked={settings.locationServices}
                      onCheckedChange={(checked) => {
                        console.log("Location services toggle clicked:", checked)
                        updateSettings({ ...settings, locationServices: checked })
                      }}
                      disabled={loadingSettings}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>

      {/* Image Preview Modal */}
      {showImagePreview && user.profilePicture && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowImagePreview(false)}>
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Profile Picture Preview</h3>
              <button
                onClick={() => setShowImagePreview(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="text-center">
              <img
                src={user.profilePicture}
                alt={`${user.firstName} ${user.lastName}`}
                className="w-48 h-48 rounded-full object-cover mx-auto mb-4"
              />
              <p className="text-gray-600 mb-4">
                {user.firstName} {user.lastName}
              </p>
              <div className="flex space-x-2 justify-center">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowImagePreview(false)
                    fileInputRef.current?.click()
                  }}
                >
                  <Camera className="h-4 w-4 mr-2" />
                  Change Picture
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    handleRemoveProfilePicture()
                    setShowImagePreview(false)
                  }}
                >
                  <X className="h-4 w-4 mr-2" />
                  Remove Picture
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

import { useState, useEffect, useCallback } from 'react'
import { getFCMToken, onMessageListener } from '@/lib/firebase'
import { toast } from 'sonner'

interface NotificationState {
  token: string | null
  isSupported: boolean
  permission: NotificationPermission
  isInitialized: boolean
}

export const useNotifications = () => {
  const [state, setState] = useState<NotificationState>({
    token: null,
    isSupported: false,
    permission: 'default',
    isInitialized: false,
  })

  // Check if notifications are supported
  useEffect(() => {
    const isSupported = 'Notification' in window && 'serviceWorker' in navigator
    setState(prev => ({ ...prev, isSupported }))
  }, [])

  // Request notification permission
  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!state.isSupported) {
      console.warn('Notifications are not supported in this browser')
      return false
    }

    try {
      const permission = await Notification.requestPermission()
      setState(prev => ({ ...prev, permission }))

      if (permission === 'granted') {
        // Register service worker with graceful error handling
        if ('serviceWorker' in navigator) {
          try {
            const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
              scope: '/',
            })
          } catch (error) {
            // Log error but don't block the flow - notifications may still work
            console.warn('Service Associate registration failed (non-blocking):', error)
            // Continue anyway - Firebase may still work without service worker in some cases
          }
        }

        // Get FCM token with graceful error handling
        try {
          const token = await getFCMToken()
          if (token) {
            setState(prev => ({ ...prev, token }))
            return true
          }
        } catch (error) {
          // Log error but don't block login - notifications are optional
          console.warn('Failed to get FCM token after permission granted (non-blocking):', error)
          return false
        }
      }

      return false
    } catch (error) {
      console.error('Error requesting notification permission:', error)
      return false
    }
  }, [state.isSupported])

  // Initialize notifications
  const initialize = useCallback(async (): Promise<boolean> => {
    if (state.isInitialized) return !!state.token

    try {
      // Check current permission
      const permission = Notification.permission
      setState(prev => ({ ...prev, permission }))

      if (permission === 'granted') {
        // Register service worker with graceful error handling
        if ('serviceWorker' in navigator) {
          try {
            const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
              scope: '/',
            })
          } catch (error) {
            // Log error but don't block the flow - notifications may still work
            console.warn('Service Associate registration failed (non-blocking):', error)
            // Continue anyway - Firebase may still work without service worker in some cases
          }
        }

        // Get FCM token with graceful error handling
        try {
          const token = await getFCMToken()
          setState(prev => ({ ...prev, token, isInitialized: true }))
          return !!token
        } catch (error) {
          // Log error but don't block login - notifications are optional
          console.warn('Failed to get FCM token during initialization (non-blocking):', error)
          setState(prev => ({ ...prev, isInitialized: true }))
          return false
        }
      } else if (permission === 'default') {
        // Request permission
        return await requestPermission()
      }

      setState(prev => ({ ...prev, isInitialized: true }))
      return false
    } catch (error) {
      // Log error but don't block login - notifications are optional
      console.warn('Error initializing notifications (non-blocking):', error)
      setState(prev => ({ ...prev, isInitialized: true }))
      return false
    }
  }, [state.isInitialized, state.token, requestPermission])

  // Listen for foreground messages
  useEffect(() => {
    if (!state.isSupported || !state.token) return

    onMessageListener().then((payload: any) => {
      if (payload) {
        const { notification, data } = payload

        if (notification) {
          const { title, body } = notification
          const notificationType = data?.type || 'info'

          // Determine toast type based on notification type
          let toastType: 'success' | 'error' | 'warning' | 'info' = 'info'
          if (notificationType.includes('assigned')) {
            toastType = 'success'
          } else if (notificationType.includes('removed')) {
            toastType = 'warning'
          } else if (notificationType.includes('completed')) {
            toastType = 'success'
          } else if (notificationType.includes('notes_added')) {
            toastType = 'info'
          } else if (notificationType.includes('notes_updated')) {
            toastType = 'info'
          } else if (notificationType.includes('error')) {
            toastType = 'error'
          }

          // Show toast notification for foreground messages
          toast[toastType](title, {
            description: body,
            action: {
              label: 'View',
              onClick: () => {
                // Navigate based on notification type
                if (data?.actionUrl) {
                  window.location.href = data.actionUrl
                } else if (data?.projectId) {
                  window.location.href = `/projects/${data.projectId}`
                } else if (data?.taskId) {
                  window.location.href = `/tasks/${data.taskId}`
                } else if (data?.click_action) {
                  window.location.href = data.click_action
                } else {
                  window.location.href = '/dashboard'
                }
              }
            },
            duration: notificationType.includes('assigned') ? 10000 : 5000
          })
        }
      }
    })
  }, [state.isSupported, state.token])

  // Save FCM token to server
  const saveTokenToServer = useCallback(async (userId: string, authToken?: string): Promise<boolean> => {
    // Try to get FCM token if not available
    let fcmToken = state.token
    if (!fcmToken) {
      try {
        fcmToken = await getFCMToken()
        if (fcmToken) {
          setState(prev => ({ ...prev, token: fcmToken }))
        }
      } catch (error) {
        console.error('Failed to get FCM token in saveTokenToServer:', error)
        return false
      }
    }

    if (!fcmToken) {
      console.error('No FCM token available to save')
      return false
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }

      // Add Authorization header if authToken is provided
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`
      }

      const response = await fetch('/api/notifications/token', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          userId,
          fcmToken: fcmToken,
        }),
      })

      if (response.ok) {
        return true
      } else {
        const errorData = await response.json().catch(() => ({}))
         return false
      }
    } catch (error) {
      console.error('Error saving FCM token to server:', error)
      return false
    }
  }, [state.token])

  // Remove FCM token from server
  const removeTokenFromServer = useCallback(async (userId: string, authToken?: string): Promise<boolean> => {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }

      // Add Authorization header if authToken is provided
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`
      }

      const response = await fetch('/api/notifications/token', {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ userId }),
      })

      if (response.ok) {
        console.log('FCM token removed from server')
        return true
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error('Failed to remove FCM token from server:', errorData.error || response.statusText)
        return false
      }
    } catch (error) {
      console.error('Error removing FCM token from server:', error)
      return false
    }
  }, [])

  return {
    ...state,
    requestPermission,
    initialize,
    saveTokenToServer,
    removeTokenFromServer,
  }
}

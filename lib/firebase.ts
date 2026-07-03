import { initializeApp, getApps } from 'firebase/app'
import { getMessaging, getToken, onMessage, isSupported, type Messaging } from 'firebase/messaging'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]

// Lazy-load messaging only when supported on the client to avoid SSR/runtime errors
let messagingPromise: Promise<Messaging | null> | null = null

const getMessagingInstance = async (): Promise<Messaging | null> => {
  if (typeof window === 'undefined') {
    return null
  }

  if (messagingPromise) {
    return messagingPromise
  }

  messagingPromise = isSupported()
    .then((supported) => (supported ? getMessaging(app) : null))
    .catch((error) => {
      console.warn('Firebase messaging not supported:', error)
      return null
    })

  return messagingPromise
}

// Get FCM token
export const getFCMToken = async (): Promise<string | null> => {
  const messaging = await getMessagingInstance()
  if (!messaging) {
    console.warn('Firebase messaging is not available in this environment.')
    return null
  }

  // Check if VAPID key is available
  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY
  if (!vapidKey) {
    console.error('VAPID key is not configured. Please add NEXT_PUBLIC_FIREBASE_VAPID_KEY to your environment variables.')
    console.error('To get your VAPID key:')
    console.error('1. Go to Firebase Console > Project Settings > Cloud Messaging')
    console.error('2. Scroll down to "Web configuration"')
    console.error('3. Copy the "Key pair" value')
    console.error('4. Add it to your .env.local file as NEXT_PUBLIC_FIREBASE_VAPID_KEY=your_key_here')
    return null
  }

  // Validate VAPID key format (should be a base64 string)
  if (!vapidKey.match(/^[A-Za-z0-9_-]+$/)) {
    console.error('Invalid VAPID key format. The key should be a base64 string without spaces or special characters.')
    return null
  }

  try {
    const token = await getToken(messaging, {
      vapidKey: vapidKey,
    })
    return token
  } catch (error) {
    // Handle service worker registration errors gracefully
    if (error instanceof Error && error.message.includes('Failed to register a ServiceWorker')) {
      console.warn('⚠️ Service Associate registration failed (non-blocking):', error.message)
      console.warn('Firebase Cloud Messaging may not work properly, but the app will continue to function.')
      return null
    }

    // If VAPID key fails, try without it (fallback for development)
    if (error instanceof Error && error.message.includes('applicationServerKey is not valid')) {
      console.warn('VAPID key failed, trying without VAPID key (development mode only)')
      try {
        const token = await getToken(messaging)
        console.warn('⚠️ FCM token obtained without VAPID key. This is not recommended for production.')
        return token
      } catch (fallbackError) {
        console.warn('Fallback token generation also failed (non-blocking):', fallbackError)
      }
    }
    
    // Log warning instead of error to avoid blocking user flow
    console.warn('An error occurred while retrieving FCM token (non-blocking):', error)
    
    // Provide specific error messages for common issues (as warnings)
    if (error instanceof Error) {
      if (error.message.includes('applicationServerKey is not valid')) {
        console.warn('⚠️ Invalid VAPID key detected!')
        console.warn('Please verify your VAPID key:')
        console.warn('1. Go to Firebase Console > Project Settings > Cloud Messaging')
        console.warn('2. Under "Web configuration", find "Key pair"')
        console.warn('3. Copy the entire key (it should start with "B" and be about 87 characters long)')
        console.warn('4. Update your .env.local file with the correct key')
        console.warn('5. Restart your development server')
      } else if (error.message.includes('permission')) {
        console.warn('Notification permission is required to get FCM token.')
      } else if (error.message.includes('messaging/permission-blocked')) {
        console.warn('Notification permission was blocked. User needs to enable notifications in browser settings.')
      } else if (error.message.includes('messaging/failed-service-worker-registration')) {
        console.warn('⚠️ Service Associate registration failed. Notifications may not work, but the app will continue to function.')
      }
    }
    
    return null
  }
}

// Handle foreground messages
export const onMessageListener = async () => {
  const messaging = await getMessagingInstance()
  if (!messaging) return Promise.resolve()

  return new Promise((resolve) => {
    onMessage(messaging, (payload: any) => {
      console.log('📱 Firebase message received in foreground:', payload)
      
      // Handle different notification types
      if (payload.notification) {
        const { title, body } = payload.notification
        const data = payload.data || {}
        
        // Show browser notification if permission is granted
        if (Notification.permission === 'granted') {
          const notification = new Notification(title, {
            body,
            icon: '/icon.svg',
            badge: '/icon.svg',
            tag: data.type || 'general',
            data: data,
            requireInteraction: data.type?.includes('assigned') || false
          })

          // Handle notification click
          notification.onclick = () => {
            window.focus()
            
            // Navigate based on notification type
            if (data.actionUrl) {
              window.location.href = data.actionUrl
            } else if (data.projectId) {
              window.location.href = `/projects/${data.projectId}`
            } else if (data.taskId) {
              window.location.href = `/tasks/${data.taskId}`
            } else {
              window.location.href = '/dashboard'
            }
            
            notification.close()
          }

          // Auto close after 8 seconds for non-critical notifications
          if (!data.type?.includes('assigned') && !data.type?.includes('notes')) {
            setTimeout(() => {
              notification.close()
            }, 8000)
          }
        }
      }
      
      resolve(payload)
    })
  })
}

export default app

// Firebase Admin SDK - Only initialize if available
let adminMessaging: any = null
let adminApp: any = null

// Function to get Firebase Admin SDK (lazy loading)
export async function getFirebaseAdmin() {
  if (typeof window !== 'undefined') {
    return null
  }

  try {
    const admin = await import('firebase-admin')
    return admin.default
  } catch (error) {
    console.warn('Firebase Admin SDK not available. Notifications will be disabled.')
    return null
  }
}

// Function to initialize Firebase Admin SDK
export async function initializeFirebaseAdmin() {
  if (typeof window !== 'undefined') {
    return { adminMessaging: null, adminApp: null }
  }

  const admin = await getFirebaseAdmin()
  if (!admin) {
    return { adminMessaging: null, adminApp: null }
  }

  try {
    const firebaseAdminConfig = {
      projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
      privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    }

    // Only initialize if we have the required config
    if (firebaseAdminConfig.projectId && firebaseAdminConfig.privateKey && firebaseAdminConfig.clientEmail) {
      // Initialize Firebase Admin
      adminApp = admin.apps.length === 0 
        ? admin.initializeApp({
            credential: admin.credential.cert(firebaseAdminConfig),
          })
        : admin.apps[0]

      adminMessaging = admin.messaging()
      
      return { adminMessaging, adminApp }
    } else {
      console.warn('Firebase Admin SDK configuration incomplete. Notifications will be disabled.')
      return { adminMessaging: null, adminApp: null }
    }
  } catch (error) {
    console.warn('Firebase Admin SDK initialization failed. Notifications will be disabled.')
    return { adminMessaging: null, adminApp: null }
  }
}

// Initialize on module load (server-side only)
if (typeof window === 'undefined') {
  initializeFirebaseAdmin().then(({ adminMessaging: messaging, adminApp: app }) => {
    adminMessaging = messaging
    adminApp = app
  })
}

export { adminMessaging, adminApp }

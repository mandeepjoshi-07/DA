// Firebase Admin SDK Configuration
// This file handles the dynamic import of firebase-admin to avoid build issues

export interface FirebaseAdminConfig {
  projectId?: string
  privateKey?: string
  clientEmail?: string
}

export function getFirebaseAdminConfig(): FirebaseAdminConfig {
  return {
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
  }
}

export function isFirebaseAdminConfigured(): boolean {
  const config = getFirebaseAdminConfig()
  return !!(config.projectId && config.privateKey && config.clientEmail)
}

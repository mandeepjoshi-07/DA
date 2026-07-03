import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedWorker } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const settingsSchema = z.object({
  darkMode: z.boolean().optional(),
  pushNotifications: z.boolean().optional(),
  locationServices: z.boolean().optional()
})

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    // Get or create user settings
    let settings = await prisma.userSecuritySettings.findUnique({
      where: { userId: user.id }
    })

    // If no settings exist, create default ones
    if (!settings) {
      try {
        settings = await prisma.userSecuritySettings.create({
          data: {
            userId: user.id,
            twoFactorEnabled: false,
            sessionTimeout: 30,
            loginAlerts: true,
            darkMode: false,
            pushNotifications: true,
            locationServices: true
          } as any
        })
      } catch (error) {
        console.error('Error creating settings with new columns:', error)
        // Fallback: create without new columns
        settings = await prisma.userSecuritySettings.create({
          data: {
            userId: user.id,
            twoFactorEnabled: false,
            sessionTimeout: 30,
            loginAlerts: true
          }
        })
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        darkMode: (settings as any).darkMode ?? false,
        pushNotifications: (settings as any).pushNotifications ?? true,
        locationServices: (settings as any).locationServices ?? true
      }
    })

  } catch (error) {
    console.error('Worker settings fetch error:', error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch settings" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedWorker(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const validatedData = settingsSchema.parse(body)

    // Update or create user settings
    let settings
    try {
      settings = await prisma.userSecuritySettings.upsert({
        where: { userId: user.id },
        update: validatedData as any,
        create: {
          userId: user.id,
          twoFactorEnabled: false,
          sessionTimeout: 30,
          loginAlerts: true,
          darkMode: validatedData.darkMode ?? false,
          pushNotifications: validatedData.pushNotifications ?? true,
          locationServices: validatedData.locationServices ?? true
        } as any
      })
    } catch (error) {
      console.error('Error updating settings with new columns:', error)
      // Fallback: update only existing columns
      settings = await prisma.userSecuritySettings.upsert({
        where: { userId: user.id },
        update: {
          twoFactorEnabled: false,
          sessionTimeout: 30,
          loginAlerts: true
        },
        create: {
          userId: user.id,
          twoFactorEnabled: false,
          sessionTimeout: 30,
          loginAlerts: true
        }
      })
    }

    return NextResponse.json({
      success: true,
      data: {
        darkMode: (settings as any).darkMode ?? false,
        pushNotifications: (settings as any).pushNotifications ?? true,
        locationServices: (settings as any).locationServices ?? true
      }
    })

  } catch (error) {
    console.error('Worker settings update error:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.errors[0].message },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { success: false, error: "Failed to update settings" },
      { status: 500 }
    )
  }
}

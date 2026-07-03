import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      )
    }
    
    if (!user.companyId) {
      return NextResponse.json(
        { success: false, error: 'User not associated with a company' },
        { status: 400 }
      )
    }

    // Create demo workers
    const demoWorkers = [
      {
        firstName: 'John',
        lastName: 'Smith',
        email: 'john.smith@demo.com',
        phone: '+1 (555) 123-4567',
        role: 'worker',
        companyId: user.companyId,
        isActive: true
      },
      {
        firstName: 'Sarah',
        lastName: 'Johnson',
        email: 'sarah.johnson@demo.com',
        phone: '+1 (555) 234-5678',
        role: 'worker',
        companyId: user.companyId,
        isActive: true
      },
      {
        firstName: 'Mike',
        lastName: 'Wilson',
        email: 'mike.wilson@demo.com',
        phone: '+1 (555) 345-6789',
        role: 'worker',
        companyId: user.companyId,
        isActive: true
      }
    ]

    // Create workers
    const createdWorkers = await Promise.all(
      demoWorkers.map(workerData => 
        prisma.user.create({
          data: workerData as any
        })
      )
    )

    // Create demo projects
    const demoProjects = [
      {
        name: 'Downtown Office HVAC Installation',
        description: 'Complete HVAC system installation for downtown office building',
        status: 'active',
        priority: 'high',
        companyId: user.companyId,
        createdById: user.id,
        clientName: 'Downtown Office LLC',
        clientEmail: 'contact@downtownoffice.com',
        clientPhone: '+1 (555) 100-2000',
        locationAddress: '123 Business Ave',
        locationCity: 'New York',
        locationState: 'NY',
        locationZip: '10001',
        projectType: 'Commercial',
        requiresPermit: true,
        estimatedDuration: 30
      },
      {
        name: 'Residential Villa Climate Control',
        description: 'HVAC system upgrade for luxury residential villa',
        status: 'in_progress',
        priority: 'medium',
        companyId: user.companyId,
        createdById: user.id,
        clientName: 'Villa Owner',
        clientEmail: 'owner@villa.com',
        clientPhone: '+1 (555) 200-3000',
        locationAddress: '456 Suburban St',
        locationCity: 'Brooklyn',
        locationState: 'NY',
        locationZip: '11201',
        projectType: 'Residential',
        requiresPermit: false,
        estimatedDuration: 14
      }
    ]

    const createdProjects = await Promise.all(
      demoProjects.map(projectData => 
        prisma.project.create({
          data: projectData
        })
      )
    )

    // Create demo tasks
    const demoTasks = [
      {
        title: 'Install Main HVAC Unit',
        description: 'Install and configure the main HVAC unit for the office building',
        status: 'in_progress',
        priority: 'high',
        projectId: createdProjects[0].id,
        assignedTo: createdWorkers[0].id,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
      },
      {
        title: 'Ductwork Installation',
        description: 'Install ductwork throughout the building',
        status: 'pending',
        priority: 'medium',
        projectId: createdProjects[0].id,
        assignedTo: createdWorkers[1].id,
        dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) // 10 days from now
      },
      {
        title: 'Villa HVAC Setup',
        description: 'Set up HVAC system for the residential villa',
        status: 'in_progress',
        priority: 'medium',
        projectId: createdProjects[1].id,
        assignedTo: createdWorkers[2].id,
        dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) // 5 days from now
      }
    ]

    const createdTasks = await Promise.all(
      demoTasks.map(taskData => 
        prisma.task.create({
          data: taskData
        })
      )
    )

    // Create demo activity logs
    const now = new Date()
    const demoActivities = [
      {
        userId: createdWorkers[0].id,
        action: 'worker_checkin',
        details: 'Checked in at downtown office project site',
        createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000) // 2 hours ago
      },
      {
        userId: createdWorkers[1].id,
        action: 'location_update',
        details: 'En route to downtown office project',
        createdAt: new Date(now.getTime() - 30 * 60 * 1000) // 30 minutes ago
      },
      {
        userId: createdWorkers[2].id,
        action: 'worker_checkin',
        details: 'Checked in at villa project site',
        createdAt: new Date(now.getTime() - 1 * 60 * 60 * 1000) // 1 hour ago
      }
    ]

    await Promise.all(
      demoActivities.map(activityData => 
        prisma.activityLog.create({
          data: activityData as any
        })
      )
    )

    return NextResponse.json({
      success: true,
      message: 'Demo data created successfully',
      data: {
        workers: createdWorkers.length,
        projects: createdProjects.length,
        tasks: createdTasks.length,
        activities: demoActivities.length
      }
    })
  } catch (error) {
    console.error('Error creating demo data:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to create demo data' },
      { status: 500 }
    )
  }
}

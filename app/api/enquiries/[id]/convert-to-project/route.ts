import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { convertEnquiryToProjectSchema } from "@/lib/validations/enquiry.validation"
import { ActivityLogService } from "@/lib/services/activity-log.service"
import { getFilteredStages } from "@/lib/constants/work-stages"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
     
    
    const validatedData = { ...body, enquiryId: id }
 
    // Check if enquiry exists and user has access
    const enquiry = await prisma.enquiry.findFirst({
      where: {
        id,
        companyId: user.companyId as any,
      },
    })

    if (!enquiry) {
      return NextResponse.json({ success: false, error: "Enquiry not found" }, { status: 404 })
    }

    // Check if enquiry is already converted
    if (enquiry.convertedToProjectId) {
      return NextResponse.json({ 
        success: false, 
        error: "Enquiry has already been converted to a project" 
      }, { status: 400 })
    }

    // Validate project manager if provided
    if (validatedData.projectManagerId && validatedData.projectManagerId !== "unassigned") {
      const manager = await prisma.user.findFirst({
        where: {
          id: validatedData.projectManagerId,
          companyId: user.companyId,
          isActive: true,
        },
      })

      if (!manager) {
        return NextResponse.json({ 
          success: false, 
          error: "Project manager not found or inactive" 
        }, { status: 400 })
      }
    }

    // Fetch company work-stage settings
    const companySettings = await prisma.company.findUnique({
      where: { id: user.companyId! },
      select: {
        workStagesEnabled: true,
        workStagePermissionEnabled: true,
        allowedWorkStages: true,
      },
    })
    const stagesToCreate = getFilteredStages(
      companySettings?.workStagesEnabled ?? true,
      companySettings?.workStagePermissionEnabled ?? false,
      Array.isArray(companySettings?.allowedWorkStages)
        ? (companySettings.allowedWorkStages as string[])
        : null
    )

    // Use transaction to ensure data consistency
     const result = await prisma.$transaction(async (tx :any) => {
      // Create the project
       // Validate project manager if provided
      let projectManagerId = null
      if (validatedData.projectManagerId && validatedData.projectManagerId !== "unassigned") {
        const projectManager = await tx.user.findFirst({
          where: {
            id: validatedData.projectManagerId,
            companyId: user.companyId!,
            isActive: true
          }
        })
        if (projectManager) {
          projectManagerId = validatedData.projectManagerId
        }
        // If project manager not found, we'll just set it to null instead of failing
      }

      const project = await tx.project.create({
        data: {
          name: validatedData.projectName,
          description: validatedData.projectDescription || enquiry.projectDescription,
          clientName: enquiry.clientName,
          clientEmail: enquiry.clientEmail,
          clientPhone: enquiry.clientPhone,
          projectType: validatedData.projectType || enquiry.projectType,
          budget: validatedData.budget || enquiry.budget,
          estimatedDuration: validatedData.estimatedDuration || enquiry.estimatedDuration,
          priority: validatedData.priority,
          locationAddress: validatedData.locationAddress || enquiry.clientAddress,
          locationCity: validatedData.locationCity,
          locationState: validatedData.locationState,
          locationZip: validatedData.locationZip,
          requiresPermit: validatedData.requiresPermit,
          hasExistingSystem: validatedData.hasExistingSystem,
          notes: validatedData.notes || enquiry.notes,
          startDate: validatedData.startDate,
          endDate: validatedData.endDate,
          unitSystem: validatedData.unitSystem || (enquiry as any).unitSystem || "Imperial",
          companyId: user.companyId!,
          createdById: user.id,
        projectManagerId: projectManagerId,
        status: "Pending",
        },
      })

      // Create workflow stages — filtered by company work-stage permissions
      const workflowStagesData = stagesToCreate.map((stageData) => ({
        projectId: project.id,
        companyId: user.companyId!,
        title: stageData.title,
        name: stageData.name,
        description: stageData.description,
        order: stageData.order,
        status: stageData.status,
        estimatedDuration: stageData.estimatedDuration,
        deliverables: JSON.stringify(stageData.deliverables),
        createdById: user.id,
      }))

      if (workflowStagesData.length > 0) {
        await tx.workflowStage.createMany({ data: workflowStagesData })
      }

      // Get the created stages to create tasks
      const createdStages = await tx.workflowStage.findMany({
        where: { projectId: project.id },
        orderBy: { order: "asc" },
      })

      // Create all tasks in batch for better performance
      const allTasksData = createdStages.flatMap((stage:any, stageIndex:any) => {
        const stageData = stagesToCreate[stageIndex]
        return [
          {
            stageId: stage.id,
            companyId: user.companyId!,
            createdById: user.id,
            title: `${stageData.name} - Planning`,
            name: `${stageData.name} - Planning`,
            description: `Plan and prepare for ${stageData.name.toLowerCase()}`,
            priority: "medium" as const,
            status: "pending" as const,
            order: 1,
            dueDate: null,
            completedDate: null,
            assigneeId: null,
          },
          {
            stageId: stage.id,
            companyId: user.companyId!,
            createdById: user.id,
            title: `${stageData.name} - Execution`,
            name: `${stageData.name} - Execution`,
            description: `Execute ${stageData.name.toLowerCase()} tasks`,
            priority: "high" as const,
            status: "pending" as const,
            order: 2,
            dueDate: null,
            completedDate: null,
            assigneeId: null,
          },
          {
            stageId: stage.id,
            companyId: user.companyId!,
            createdById: user.id,
            title: `${stageData.name} - Review`,
            name: `${stageData.name} - Review`,
            description: `Review and validate ${stageData.name.toLowerCase()} completion`,
            priority: "medium" as const,
            status: "pending" as const,
            order: 3,
            dueDate: null,
            completedDate: null,
            assigneeId: null,
          },
        ]
      })

      if (allTasksData.length > 0) {
        await tx.workflowTask.createMany({ data: allTasksData })
      }

      // Update enquiry to mark as converted
      const updatedEnquiry = await tx.enquiry.update({
        where: { id },
        data: {
          status: "converted",
          convertedToProjectId: project.id,
        },
      })

      return { project, enquiry: updatedEnquiry }
    })

    // Log activity
    await ActivityLogService.logActivity({
      userId: user.id,
      companyId: user.companyId!,
      action: "enquiry_converted_to_project",
      entityType: "enquiry",
      entityId: id,
      metadata: {
        enquiryNumber: enquiry.enquiryNumber,
        clientName: enquiry.clientName,
        projectId: result.project.id,
        projectName: result.project.name,
      } as any,
    })

    return NextResponse.json({ 
      success: true, 
      data: {
        project: result.project,
        enquiry: result.enquiry,
      },
      message: "Enquiry successfully converted to project"
    })
  } catch (error) {
    console.error("Convert enquiry to project error:", error)
    
    if (error instanceof Error && error.name === "ZodError") {
      console.error("Validation error details:", error.message)
      return NextResponse.json({ 
        success: false, 
        error: "Validation error", 
        details: error.message 
      }, { status: 400 })
    }
    
    // Log more details for debugging
    if (error instanceof Error) {
      console.error("Error message:", error.message)
      console.error("Error stack:", error.stack)
    }
    
    return NextResponse.json({ 
      success: false, 
      error: "Internal server error",
      details: process.env.NODE_ENV === "development" ? error?.toString() : undefined
    }, { status: 500 })
  }
}

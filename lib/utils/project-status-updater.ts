import { prisma } from "@/lib/db"

/**
 * Calculates overall project progress from workflow stages
 * @param projectId - The project ID
 * @returns The overall progress percentage (0-100)
 */
export async function calculateProjectProgress(projectId: string): Promise<number> {
  try {
    const stages = await prisma.workflowStage.findMany({
      where: { projectId },
      select: {
        progress: true,
      },
    })

    if (stages.length === 0) {
      return 0
    }

    const totalProgress = stages.reduce((sum, stage) => sum + (stage.progress || 0), 0)
    const overallProgress = Math.round(totalProgress / stages.length)

    return overallProgress
  } catch (error) {
    console.error("Error calculating project progress:", error)
    return 0
  }
}

/**
 * Updates project status based on overall progress
 * - If progress > 0% and < 100%: set to "in_progress"
 * - If progress = 100%: set to "completed"
 * - If progress = 0%: keep as "pending" (unless already in progress/completed)
 * 
 * @param projectId - The project ID
 * @param userId - The user ID (for activity logging)
 * @param companyId - The company ID
 * @returns The updated project status or null if no update was needed
 */
export async function updateProjectStatusBasedOnProgress(
  projectId: string,
  userId?: string,
  companyId?: string
): Promise<string | null> {
  try {
    // Get current project
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        name: true,
        status: true,
      },
    })

    if (!project) {
      console.error(`Project ${projectId} not found`)
      return null
    }

    // Calculate overall progress
    const overallProgress = await calculateProjectProgress(projectId)

    // Determine new status based on progress
    let newStatus: string | null = null

    if (overallProgress === 100) {
      // Project is 100% complete
      if (project.status !== "completed" && project.status !== "Completed") {
        newStatus = "completed"
      }
    } else if (overallProgress > 0 && overallProgress < 100) {
      // Project is in progress (but not complete)
      if (project.status === "pending" || project.status === "Pending") {
        newStatus = "in_progress"
      }
      // If already in_progress or In Progress, keep it
      // If already completed but progress dropped, change to in_progress
      if (project.status === "completed" || project.status === "Completed") {
        newStatus = "in_progress"
      }
    } else if (overallProgress === 0) {
      // Project hasn't started yet
      // Only change to pending if it was in progress or completed (shouldn't happen, but handle it)
      if (project.status === "in_progress" || project.status === "In Progress") {
        newStatus = "pending"
      }
      // If already completed, don't change it back to pending
    }

    // Update project status if needed
    if (newStatus && newStatus !== project.status) {
      await prisma.project.update({
        where: { id: projectId },
        data: {
          status: newStatus,
          ...(newStatus === "completed" && { endDate: new Date() }),
          updatedAt: new Date(),
        },
      })

      // Log activity if user and company are provided
      if (userId && companyId) {
        try {
          await prisma.activityLog.create({
            data: {
              projectId: projectId,
              companyId: companyId,
              userId: userId,
              action: "project_status_updated",
              description: `Project status automatically updated to "${newStatus}" based on progress (${overallProgress}%)`,
              metadata: JSON.stringify({
                projectId: projectId,
                projectName: project.name,
                oldStatus: project.status,
                newStatus: newStatus,
                overallProgress: overallProgress,
                triggeredBy: "progress_calculation",
              }),
            } as any,
          })
        } catch (activityError) {
          // Don't fail if activity logging fails
          console.error("Failed to log activity:", activityError)
        }
      }

      console.log(
        `Project ${projectId} (${project.name}) status updated from "${project.status}" to "${newStatus}" based on progress: ${overallProgress}%`
      )

      return newStatus
    }

    return null
  } catch (error) {
    console.error("Error updating project status based on progress:", error)
    return null
  }
}


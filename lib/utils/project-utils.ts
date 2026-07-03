import { prisma } from "@/lib/db"

/**
 * Check if a project has existing work sessions
 * @param projectId - The project ID to check
 * @returns Promise<boolean> - True if project has work sessions, false otherwise
 */
export async function hasWorkSessions(projectId: string): Promise<boolean> {
  try {
    const workSessionCount = await prisma.workSession.count({
      where: {
        projectId: projectId,
      },
    })
    
    return workSessionCount > 0
  } catch (error) {
    console.error("Error checking work sessions:", error)
    return false
  }
}

/**
 * Get work session count for a project
 * @param projectId - The project ID to check
 * @returns Promise<number> - Number of work sessions
 */
export async function getWorkSessionCount(projectId: string): Promise<number> {
  try {
    return await prisma.workSession.count({
      where: {
        projectId: projectId,
      },
    })
  } catch (error) {
    console.error("Error getting work session count:", error)
    return 0
  }
}


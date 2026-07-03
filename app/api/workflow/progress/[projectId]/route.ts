import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"

export async function GET(request: NextRequest, { params }: { params: { projectId: string } }) {
  try {
    const {projectId} = await params;
    const stages = await prisma.workflowStage.findMany({
      where: { projectId: projectId },
      select: {
        id: true,
        status: true,
        progress: true,
      },
    })

    if (stages.length === 0) {
      return NextResponse.json({
        success: true,
        data: {
          progress: 0,
          completedStages: 0,
          totalStages: 0,
        },
      })
    }

    const completedStages = stages.filter((stage:any) => stage.status === "completed").length
    const totalProgress = stages.reduce((sum:any, stage:any) => sum + stage.progress, 0)
    const averageProgress = Math.round(totalProgress / stages.length)

    return NextResponse.json({
      success: true,
      data: {
        progress: averageProgress,
        completedStages,
        totalStages: stages.length,
      },
    })
  } catch (error) {
    console.error("Error calculating project progress:", error)
    return NextResponse.json({ success: false, error: "Failed to calculate project progress" }, { status: 500 })
  }
}

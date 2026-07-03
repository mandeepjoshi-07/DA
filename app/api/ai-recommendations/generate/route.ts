import { NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"
import { generateAiRecommendations, type AiRecommendationInput } from "@/lib/ai/generateRecommendations"

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request as any)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = (await request.json()) as Partial<AiRecommendationInput>

    const requiredTR = Number(body?.requiredTR || 0)
    if (!requiredTR || requiredTR <= 0) {
      return NextResponse.json({ success: false, error: "requiredTR is required" }, { status: 400 })
    }

    const singles = Array.isArray(body?.singles) ? body!.singles! : []
    const combinations = Array.isArray(body?.combinations) ? body!.combinations! : []
    const requirements = body?.requirements || {}

    const result = await generateAiRecommendations({
      requiredTR,
      requirements,
      singles: singles as any,
      combinations: combinations as any,
    })

    return NextResponse.json({ success: true, data: result })
  } catch (err: any) {
    const msg: string = err?.message || ""
    // Quota / billing errors — degrade gracefully instead of returning 500
    if (msg.includes("429") || msg.includes("insufficient_quota") || msg.includes("quota")) {
      return NextResponse.json({ success: false, error: "AI suggestions unavailable (quota exceeded)" }, { status: 200 })
    }
    console.error("/api/ai-recommendations/generate error:", err)
    return NextResponse.json({ success: false, error: msg || "Unexpected error" }, { status: 500 })
  }
}



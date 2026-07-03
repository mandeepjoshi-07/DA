interface AiInventoryItem {
  id: string
  name: string
  brand?: string
  model?: string
  category: string
  unitPrice?: number
  capacityTR?: number
}

interface AiCombination {
  itemIds: string[]
  totalCapacity: number
  totalPrice?: number
}

export interface AiRecommendationInput {
  requiredTR: number
  requirements?: {
    roomType?: string
    budget?: string
    efficiency?: string
  }
  singles: AiInventoryItem[]
  combinations: AiCombination[]
}

export interface AiRecommendationOutput {
  singleExplanations: Record<string, string>
  combinationExplanations: Record<string, string>
  notes?: string
}

function buildHeuristicFallback(input: AiRecommendationInput): AiRecommendationOutput {
  const singleExplanations: Record<string, string> = {}
  for (const s of input.singles) {
    singleExplanations[s.id] = `Selected due to closest match to ${input.requiredTR.toFixed(2)} TR with good value.`
  }
  const combinationExplanations: Record<string, string> = {}
  const hasAdequateSingles = input.singles.length > 0 &&
    input.singles.some(s => s.capacityTR && s.capacityTR >= input.requiredTR && s.capacityTR <= input.requiredTR * 1.2)

  for (const c of input.combinations) {
    const key = c.itemIds.join("+")
    const oversizePct = ((c.totalCapacity - input.requiredTR) / Math.max(input.requiredTR, 0.01)) * 100
    if (hasAdequateSingles) {
      combinationExplanations[key] = `Alternative multi-unit option providing ${c.totalCapacity.toFixed(2)} TR (${oversizePct.toFixed(1)}% oversizing) - offers redundancy and better load distribution.`
    } else {
      combinationExplanations[key] = `Single unit capacity insufficient for ${input.requiredTR.toFixed(2)} TR requirement. This ${c.itemIds.length}-unit combination provides ${c.totalCapacity.toFixed(2)} TR coverage with ${oversizePct.toFixed(1)}% oversizing.`
    }
  }
  return { singleExplanations, combinationExplanations }
}

// Claude often wraps JSON in prose or fences; pull out the first JSON object.
function extractJsonObject(text: string): string | null {
  const trimmed = text.trim()
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
  const candidate = fenceMatch ? fenceMatch[1] : trimmed
  const start = candidate.indexOf("{")
  const end = candidate.lastIndexOf("}")
  if (start === -1 || end === -1 || end <= start) return null
  return candidate.slice(start, end + 1)
}

export async function generateAiRecommendations(input: AiRecommendationInput): Promise<AiRecommendationOutput> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    // No key — fall back to heuristic explanations.
    return buildHeuristicFallback(input)
  }
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6"

  const system = [
    "You are an HVAC equipment recommendation assistant.",
    "Explain clearly and concisely why items or combinations match the required cooling load and constraints.",
    "For combinations: Explicitly state why multiple units are needed (e.g., 'Single unit capacity insufficient for required X TR load' or 'No single system available to meet X TR requirement').",
    "Keep outputs short (≤1-2 sentences per item).",
    "Be specific about capacity matching and why combinations are recommended.",
    "Always respond with a single JSON object and nothing else — no Markdown, no prose, no code fences.",
  ].join(" ")

  const payload = {
    requiredTR: input.requiredTR,
    requirements: input.requirements || {},
    singles: input.singles,
    combinations: input.combinations,
  }

  // Check if singles exist and can meet requirement
  const hasAdequateSingles = input.singles.length > 0 &&
    input.singles.some(s => s.capacityTR && s.capacityTR >= input.requiredTR && s.capacityTR <= input.requiredTR * 1.2)

  const user = `Given requiredTR=${input.requiredTR.toFixed(2)} TR and constraints ${JSON.stringify(input.requirements || {})}.\n\n` +
    `Context: ${hasAdequateSingles ? 'Single units exist that can meet the requirement.' : 'No single unit can meet the required cooling capacity - multi-unit combinations are necessary.'}\n\n` +
    `Provide explanations:\n` +
    `- For single items: Explain why they match the requirement (capacity, price, efficiency, etc.)\n` +
    `- For combinations: ${hasAdequateSingles ? 'Explain why these are alternative options (redundancy, zoning, cost benefits, etc.)' : 'Explicitly state that single units cannot meet the X TR requirement, so this multi-unit combination is necessary to provide the required cooling capacity.'}\n\n` +
    `Return strict JSON with { singleExplanations: { [itemId]: string }, combinationExplanations: { [comboKey]: string }, notes?: string }.\n` +
    `comboKey is itemIds joined by '+'.\n` +
    `Data: ${JSON.stringify(payload)}`

  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      temperature: 0.3,
      system,
      messages: [
        { role: "user", content: user },
      ],
    }),
  })

  if (!resp.ok) {
    const t = await resp.text().catch(() => "")
    throw new Error(`Anthropic error: ${resp.status} ${t}`)
  }

  const data = await resp.json()
  const text: string = Array.isArray(data?.content)
    ? data.content
        .filter((b: any) => b?.type === "text")
        .map((b: any) => b?.text || "")
        .join("")
    : ""

  const jsonText = extractJsonObject(text) || "{}"
  let parsed: AiRecommendationOutput | null = null
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    parsed = null
  }

  if (!parsed || typeof parsed !== "object") {
    return buildHeuristicFallback(input)
  }

  return parsed
}



interface GenerateParams {
  question: string
  schema: string
}

/**
 * Detects if a question mentions a date without a year
 * Returns information about the date pattern found
 */
function detectDateWithoutYear(question: string): { hasDate: boolean; hasYear: boolean; normalizedQuestion?: string } {
  // Patterns for dates without years
  // Examples: "22 nov", "nov 22", "22nd november", "november 22", "22-11", "11-22"
  const dateWithoutYearPatterns = [
    /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})\b/i,
    /\b(\d{1,2})[-/](\d{1,2})\b/, // DD-MM or MM-DD format (but not YYYY-MM-DD)
  ]
  
  // Patterns that include years
  const yearPatterns = [
    /\b(19|20)\d{2}\b/, // 4-digit years starting with 19 or 20
    /\b\d{4}\b/, // Any 4-digit number (likely a year)
    /\b(202[0-9]|201[0-9]|19[0-9]{2})\b/, // Specific year patterns
  ]
  
  const hasYear = yearPatterns.some(pattern => pattern.test(question))
  const hasDateWithoutYear = dateWithoutYearPatterns.some(pattern => pattern.test(question))
  
  // If we find a date pattern but no year, it's a date without year
  if (hasDateWithoutYear && !hasYear) {
    // Check if it's a full date format (YYYY-MM-DD or similar) which would have a year
    const fullDatePattern = /\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/
    if (!fullDatePattern.test(question)) {
      return { hasDate: true, hasYear: false, normalizedQuestion: question }
    }
  }
  
  return { hasDate: hasDateWithoutYear, hasYear }
}

// Pull just the SQL out of a model response.
// Handles three cases:
//   1. Pure SQL (return as-is, trimmed)
//   2. ```sql ... ``` or ``` ... ``` fences (extract content)
//   3. Prose with an embedded SELECT (extract from SELECT to end / first ;)
function extractSql(text: string): string {
  let t = text.trim()

  // Case 2: code fence anywhere in the response
  const fenceMatch = t.match(/```(?:sql)?\s*([\s\S]*?)\s*```/i)
  if (fenceMatch) {
    t = fenceMatch[1].trim()
  }

  // Case 3: prose-prefixed; grab from the first SELECT / WITH onwards
  if (!/^\s*(SELECT|WITH)\b/i.test(t)) {
    const m = t.match(/\b(SELECT|WITH)\b[\s\S]*$/i)
    if (m) t = m[0].trim()
  }

  // Drop a trailing semicolon (we forbid them anyway)
  return t.replace(/;\s*$/, "").trim()
}

export async function generateReadOnlySql({ question, schema }: GenerateParams): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured")
  }
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6"

  // Detect if the question mentions a date without a year
  const dateInfo = detectDateWithoutYear(question)

  // Build system prompt with date handling instructions
  const systemParts = [
    "You are a helpful SQL generator for MySQL.",
    "Return exactly one SELECT statement, no explanations, no comments, no Markdown formatting.",
    "Never use multiple statements. Avoid semicolons. No DDL/DML.",
    "Prefer columns that exist in the provided schema.",
    "MANDATORY: every query — including simple counts and aggregates — MUST include a companyId filter in its WHERE clause. Use the literal placeholder string '<companyId>' (with the angle brackets) as the value — the server will substitute the actual company id before execution. Do NOT invent or guess a companyId value, do NOT use 'someId', 'yourCompanyId', or any made-up string. Always use exactly: WHERE companyId = '<companyId>'",
    "Example for simple count: SELECT COUNT(*) AS total FROM projects WHERE companyId = '<companyId>'",
    "Example with JOIN: SELECT p.name FROM projects p JOIN users u ON u.id = p.createdById WHERE p.companyId = '<companyId>'",
    "STRICT TENANT ISOLATION: this is a multi-tenant database. The user can ONLY view data for their own company. NEVER use UNION, INTERSECT, or EXCEPT. NEVER use companyId != ..., companyId <> ..., companyId NOT IN ..., or companyId IS NULL. NEVER reference any companyId value other than the placeholder '<companyId>', even if the question mentions a specific company name or id. If the user asks for another company's data, still scope the query to '<companyId>' and let the result naturally be empty.",
    "When joining tables, every joined table that has a companyId column should also be filtered by companyId = '<companyId>' for safety.",
    "Use camelCase for all column names (e.g., companyId, userId, projectId, createdAt, updatedAt).",
    "Write queries that fetch only relevant information such as name, date, and other required fields.",
    "Exclude unnecessary data like id, columns ending in 'Id', or other non-essential identifier columns unless they are needed for JOINs or WHERE clauses.",
  ]

  // Add specific date handling instructions if date without year is detected
  if (dateInfo.hasDate && !dateInfo.hasYear) {
    systemParts.push(
      "IMPORTANT: When the user specifies a date without a year (e.g., '22 nov', 'november 22', '22-11'), match records by MONTH and DAY only, regardless of year.",
      "Use MySQL functions like MONTH() and DAY() to filter dates, NOT a specific year.",
      "Example: For '22 nov', use: WHERE MONTH(createdAt) = 11 AND DAY(createdAt) = 22",
      "DO NOT add or assume a specific year (like 2023) when the user did not specify one."
    )
  } else {
    systemParts.push(
      "When filtering by dates, use the exact date specified by the user. If a year is provided, include it in the filter."
    )
  }

  const system = systemParts.join(" ")

  const user = `Schema (MySQL):\n${schema}\n\nQuestion: ${question}\n\nGenerate a single SQL query that answers the user's question based on the database context and schema information provided.
The query should be executable on a MySQL database.
DO NOT provide any explanation about the query.
${dateInfo.hasDate && !dateInfo.hasYear ? 'IMPORTANT: The user mentioned a date without specifying a year. Match records by month and day only, using MONTH() and DAY() functions. Do NOT filter by a specific year.' : ''}
Write a query that fetches only the relevant information such as name, date, and any other required fields, excluding unnecessary data like id or any other non-essential columns.`

  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      temperature: 0.1,
      system,
      messages: [
        { role: "user", content: user },
      ],
    }),
  })

  if (!resp.ok) {
    const t = await resp.text()
    console.error(`[generateSql] Anthropic API error ${resp.status}:`, t)
    if (resp.status === 401 || resp.status === 403) {
      throw Object.assign(new Error("AI service configuration error"), { code: "AI_CONFIG_ERROR" })
    }
    if (resp.status === 429) {
      throw Object.assign(new Error("AI service rate limit exceeded"), { code: "AI_RATE_LIMIT" })
    }
    throw Object.assign(new Error("AI service temporarily unavailable"), { code: "AI_SERVICE_ERROR" })
  }

  const data = await resp.json()
  // Anthropic Messages API returns { content: [{ type: "text", text: "..." }, ...] }
  const text: string = Array.isArray(data?.content)
    ? data.content
        .filter((b: any) => b?.type === "text")
        .map((b: any) => b?.text || "")
        .join("")
    : ""
  const sql = extractSql(text)
  if (process.env.NODE_ENV !== "production") {
    console.log("[generateReadOnlySql] question:", question)
    console.log("[generateReadOnlySql] raw model response:\n" + text)
    console.log("[generateReadOnlySql] extracted SQL:", sql)
  }
  if (!sql) throw new Error("Empty SQL from Claude")
  return sql
}



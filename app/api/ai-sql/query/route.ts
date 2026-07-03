import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { buildSchemaSummary } from "@/lib/db/schemaIntrospection"
import { generateReadOnlySql } from "@/lib/ai/generateSql"
import { ensureSafeSelect } from "@/lib/sql/sanitize"

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request as any)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }
    // Use the FK column directly — matches the rest of the app (e.g. the
    // Projects API filters by user.companyId). user.company.id is the same
    // value via the relation include but only present when the join loaded.
    const companyId = user.companyId
    if (!companyId) {
      return NextResponse.json(
        { success: false, error: "Your account is not associated with a company. Please contact support." },
        { status: 403 }
      )
    }

    const body = await request.json()
    const question: string = String(body?.question || "").trim()
    if (!question) {
      return NextResponse.json({ success: false, error: "Please enter a question about your data." }, { status: 400 })
    }

    // Validate question is meaningful (not random gibberish)
    // Check minimum length
    if (question.length < 5) {
      return NextResponse.json({ success: false, error: "Please enter a question with at least 5 characters." }, { status: 400 })
    }

    // Check if question contains only numbers or single repeated character (obvious gibberish)
    if (/^\d+$/.test(question) || /^(.)\1+$/.test(question)) {
      return NextResponse.json({ success: false, error: "I couldn't understand your question. Please try asking something like 'Show me all users' or 'List my projects'." }, { status: 400 })
    }

    // Check if question has at least one letter (reject pure symbol/number strings)
    if (!/[a-zA-Z]/.test(question)) {
      return NextResponse.json({ success: false, error: "Please ask your question using words. For example, 'Show me all clients' or 'How many invoices do I have?'" }, { status: 400 })
    }

    // Detect random keyboard mashing patterns
    // Check for consecutive consonants without vowels (common in random typing)
    const hasTooManyConsecutiveConsonants = /[bcdfghjklmnpqrstvwxyz]{5,}/i.test(question)
    if (hasTooManyConsecutiveConsonants && !question.includes(' ')) {
      return NextResponse.json({ success: false, error: "I couldn't understand your question. Please try asking something like 'Show me all users' or 'List my projects'." }, { status: 400 })
    }

    // Check for sequences that look like random typing (e.g., "asdf", "qwerty", "zxcv")
    const randomPatterns = ['asdf', 'qwerty', 'zxcv', 'hjkl', 'fdsa', 'tyuiop', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm']
    const questionLower = question.toLowerCase()
    if (randomPatterns.some(pattern => questionLower.includes(pattern))) {
      return NextResponse.json({ success: false, error: "I couldn't understand your question. Please try asking something like 'Show me all users' or 'List my projects'." }, { status: 400 })
    }

    // Require at least one space or question word for longer strings
    // Questions typically have spaces or start with question words
    if (question.length >= 8) {
      const hasSpaces = question.includes(' ')
      const hasQuestionWords = /\b(what|how|which|who|when|where|why|show|list|find|get|count|select)\b/i.test(question)
      const hasDatabaseTerms = /\b(table|column|data|record|query|database|db)\b/i.test(question)

      if (!hasSpaces && !hasQuestionWords && !hasDatabaseTerms) {
        return NextResponse.json({ success: false, error: "I couldn't understand your question. Please try asking something like 'Show me all users' or 'List my projects'." }, { status: 400 })
      }
    }

    // Block destructive and unsupported request types
    const BLOCKED_INTENTS: Array<{ pattern: RegExp; message: string }> = [
      {
        pattern: /\b(delete|remove|drop|truncate)\b.{0,40}\b(this|the|my|a|an|all|that|these|those|record|entry|item|project|client|invoice|user)\b/i,
        message: "I can only read and display your data — I cannot delete or remove records. Please use the application to make changes.",
      },
      {
        pattern: /\b(update|modify|change|edit|alter)\b.{0,40}\b(this|the|my|a|an|all|that|these|those|record|entry|item|project|client|invoice|user)\b/i,
        message: "I can only read and display your data — I cannot update or modify records. Please use the application to make changes.",
      },
      {
        pattern: /\b(add|insert|create)\s+(a\s+new|new)\b/i,
        message: "I can only read and display your data — I cannot create or add new records. Please use the application to make changes.",
      },
      {
        pattern: /\b(write|generate)\s+(the\s+)?(source\s+)?(code|script|function|program|component|api)\b/i,
        message: "I can only answer questions about your business data. I cannot generate code or scripts. Try asking something like 'show me all projects' or 'how many invoices do I have?'",
      },
      {
        pattern: /\bgive\s+me\s+(the\s+)?(source\s+)?(code|script|source\s+code)\b/i,
        message: "I can only answer questions about your business data. I cannot provide source code. Try asking something like 'show me all projects' or 'how many invoices do I have?'",
      },
    ]
    for (const { pattern, message } of BLOCKED_INTENTS) {
      if (pattern.test(question)) {
        return NextResponse.json({ success: false, error: message }, { status: 400 })
      }
    }

    // Helper function to detect if question mentions date without year
    const detectDateWithoutYear = (q: string): boolean => {
      const datePatterns = [
        /\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
        /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})\b/i,
      ]
      const yearPatterns = [/\b(19|20)\d{2}\b/, /\b\d{4}\b/]
      const hasDate = datePatterns.some(p => p.test(q))
      const hasYear = yearPatterns.some(p => p.test(q))
      const fullDatePattern = /\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/
      return hasDate && !hasYear && !fullDatePattern.test(q)
    }

    // Introspect DB schema (compact)
    const schema = await buildSchemaSummary(prisma);

    // Check if question has date without year
    const hasDateWithoutYear = detectDateWithoutYear(question)

    // Ask Claude to produce a single SELECT … SQL
    const sqlCandidate = await generateReadOnlySql({ question, schema })

    // Validate and enforce safety
    const { sql, requiresCompanyFilter } = ensureSafeSelect(sqlCandidate)

    // Validate that SQL doesn't have hardcoded year when user didn't specify one
    if (hasDateWithoutYear) {
      // Check for hardcoded year patterns like '2023-11-22', '2024-11-22', etc.
      const hardcodedYearPattern = /['"](19|20)\d{2}[-/]\d{1,2}[-/]\d{1,2}['"]/i
      if (hardcodedYearPattern.test(sql)) {
        console.warn('WARNING: Generated SQL contains hardcoded year when user did not specify one:', sql)
        // The prompt should handle this, but we log it for debugging
      }
      // Check if SQL uses MONTH() and DAY() functions (which is correct for date without year)
      const usesMonthDay = /\bMONTH\s*\(/i.test(sql) && /\bDAY\s*\(/i.test(sql)
      if (!usesMonthDay && hardcodedYearPattern.test(sql)) {
        console.warn('WARNING: SQL should use MONTH() and DAY() functions instead of hardcoded year')
      }
    }

    // Convert snake_case to camelCase if AI generates snake_case
    // Database actually uses camelCase (e.g., companyId, not company_id).
    // Run this BEFORE the companyId check so a `company_id` predicate from the
    // model doesn't get rejected before normalization.
    const convertSnakeToCamel = (sqlStr: string): string => {
      // Convert common snake_case patterns to camelCase
      const snakeToCamelMap: Record<string, string> = {
        'company_id': 'companyId',
        'user_id': 'userId',
        'project_id': 'projectId',
        'stage_id': 'stageId',
        'client_id': 'clientId',
        'supplier_id': 'supplierId',
        'invoice_id': 'invoiceId',
        'task_id': 'taskId',
        'order_id': 'orderId',
      }

      let converted = sqlStr
      // Replace snake_case identifiers that are column names
      for (const [snake, camel] of Object.entries(snakeToCamelMap)) {
        // Match as whole word (with word boundaries)
        const regex = new RegExp(`\\b${snake}\\b`, 'gi')
        converted = converted.replace(regex, camel)
      }

      return converted
    }

    let finalSql = convertSnakeToCamel(sql)

    // ── Multi-tenant scope enforcement ─────────────────────────────────────
    // Force EVERY `companyId = '<x>'` or `companyId IN (...)` predicate in
    // the query — including in subqueries — to the authenticated user's
    // companyId. This makes it impossible for a generated query to read
    // another tenant's data even if the model is asked to.
    const enforceCompanyIdScope = (sqlStr: string, value: string): string => {
      let s = sqlStr

      // Replace `[alias.]companyId = 'anything'` (with or without backticks).
      s = s.replace(
        /(\b\w+\s*\.\s*)?`?companyId`?\s*=\s*'(?:[^'\\]|\\.)*'/gi,
        (_match, prefix) => {
          const lhs = prefix
            ? `${prefix.replace(/\s+/g, "").replace(/\.$/, "")}.\`companyId\``
            : "`companyId`"
          return `${lhs} = '${value}'`
        }
      )

      // Collapse `[alias.]companyId IN (anything)` into a single = predicate.
      s = s.replace(
        /(\b\w+\s*\.\s*)?`?companyId`?\s*IN\s*\([^)]*\)/gi,
        (_match, prefix) => {
          const lhs = prefix
            ? `${prefix.replace(/\s+/g, "").replace(/\.$/, "")}.\`companyId\``
            : "`companyId`"
          return `${lhs} = '${value}'`
        }
      )

      return s
    }
    finalSql = enforceCompanyIdScope(finalSql, companyId)

    // Multi-tenant safety: every query MUST be scoped by companyId. If the
    // model forgot to add the predicate, inject one against the first FROM
    // table/alias. Models are inconsistent with simple counts, so we don't
    // rely on the prompt alone.
    const injectCompanyFilter = (sqlStr: string): string => {
      const fromMatch = sqlStr.match(/\bFROM\s+`?(\w+)`?(?:\s+(?:AS\s+)?`?(\w+)`?)?/i)
      if (!fromMatch) return sqlStr
      const tableOrAlias = fromMatch[2] || fromMatch[1]
      const predicate = `\`${tableOrAlias}\`.\`companyId\` = '${companyId}'`

      // Strip any existing trailing semicolon (sanitizer also does this; defensive).
      let s = sqlStr.replace(/;\s*$/, "").trim()

      if (/\bWHERE\b/i.test(s)) {
        // Insert as the first predicate in the existing WHERE clause.
        return s.replace(/\bWHERE\b/i, `WHERE ${predicate} AND `)
      }

      // No WHERE — insert before GROUP BY / HAVING / ORDER BY / LIMIT.
      const tail = s.search(/\b(GROUP\s+BY|HAVING|ORDER\s+BY|LIMIT)\b/i)
      if (tail !== -1) {
        return `${s.slice(0, tail)}WHERE ${predicate} ${s.slice(tail)}`
      }
      return `${s} WHERE ${predicate}`
    }

    if (!/\bcompanyId\b/i.test(finalSql)) {
      console.warn("AI SQL missing companyId predicate; auto-injecting. Original:", finalSql)
      finalSql = injectCompanyFilter(finalSql)
    }

    // After injection (if any), the predicate must be present. If injection
    // somehow failed (no FROM clause matched), refuse to run.
    if (!/\bcompanyId\b/i.test(finalSql)) {
      console.error("AI SQL still missing companyId after injection. SQL:", finalSql)
      return NextResponse.json(
        {
          success: false,
          error: "I couldn't process your request. Please try rephrasing your question to be more specific.",
          ...(process.env.NODE_ENV !== "production" ? { details: "Could not inject companyId filter (no FROM clause detected).", sql: finalSql } : {}),
        },
        { status: 400 }
      )
    }

    // Add automatic LIMIT if not present
    const hasLimit = /\blimit\b\s+\d+/i.test(finalSql)
    if (!hasLimit) {
      finalSql = `${finalSql} LIMIT 200`
    }

    // Replace common placeholder tokens with the actual company id
    // Handles various placeholder patterns: quoted, unquoted, template syntax, etc.
    const replaceCompanyPlaceholders = (s: string, value: string) => {
      // Handle quoted placeholders: 'yourCompanyId', 'your_company_id', etc.
      s = s.replace(/'yourCompanyId'/gi, `'${value}'`)
      s = s.replace(/'your_company_id'/gi, `'${value}'`)
      s = s.replace(/'<company_id>'/gi, `'${value}'`)
      s = s.replace(/'<companyId>'/gi, `'${value}'`)
      s = s.replace(/'someId'/gi, `'${value}'`)
      s = s.replace(/'someCompanyId'/gi, `'${value}'`)
      s = s.replace(/'currentCompanyId'/gi, `'${value}'`)
      s = s.replace(/'company_id'/gi, `'${value}'`)
      s = s.replace(/'companyId'/gi, `'${value}'`)

      // Handle unquoted placeholders (for use in WHERE clauses, etc.)
      s = s.replace(/\byourCompanyId\b/gi, value)
      s = s.replace(/\byour_company_id\b/gi, value)
      s = s.replace(/\b<company_id>\b/gi, value)
      s = s.replace(/\b<companyId>\b/gi, value)
      s = s.replace(/\b\{\{\s*company_id\s*\}\}\b/gi, value)
      s = s.replace(/\b\{\{\s*companyId\s*\}\}\b/gi, value)

      return s
    }
    finalSql = replaceCompanyPlaceholders(finalSql, companyId)

    if (process.env.NODE_ENV !== "production") {
      console.log("[ai-sql] companyId:", companyId)
      console.log("[ai-sql] finalSql:", finalSql)
    }

    // Execute query
    // Using unsafe due to dynamic SQL; we validated string for SELECT-only
    // Note: We do not pass parameters since the SQL is not parameterized.
    let rows: any[] = []
    try {
      rows = await prisma.$queryRawUnsafe(finalSql)
      if (process.env.NODE_ENV !== "production") {
        console.log("[ai-sql] row count:", rows.length, "first row:", rows[0])
      }
    } catch (dbError: any) {
      // Handle database-specific errors
      const errorCode = dbError?.code || 'UNKNOWN'
      const errorMessage = dbError?.message || 'Database error'

      console.error("[ai-sql] DB error:", errorCode, errorMessage, dbError)

      if (errorCode === 'P2010' || errorMessage.includes('Unknown column')) {
        return NextResponse.json({
          success: false,
          error: "I couldn't find the information you're looking for. Please try rephrasing your question using different terms or ask about a different aspect of your data.",
        }, { status: 400 })
      }

      if (errorMessage.includes('syntax error') || errorMessage.includes('SQL syntax')) {
        return NextResponse.json({
          success: false,
          error: "I'm having trouble understanding your question. Could you please rephrase it differently?",
        }, { status: 400 })
      }

      return NextResponse.json({
        success: false,
        error: "I couldn't retrieve the data you requested. Please try rephrasing your question or asking about something else.",
      }, { status: 400 })
    }

    // Helper to convert Prisma Decimal format (s, e, d) to string
    const convertDecimal = (val: any): string | null => {
      // Check if it's a Prisma Decimal object with s, e, d properties
      if (val && typeof val === 'object' && 's' in val && 'e' in val && 'd' in val) {
        try {
          // If it has a toString method (Prisma Decimal instance), use it
          if (typeof val.toString === 'function') {
            return val.toString()
          }

          // Convert digits array to string
          // Handle both [3, 1, 8] and [318] formats
          let digitsStr = ''
          if (Array.isArray(val.d)) {
            // If array contains numbers, join them as strings
            digitsStr = val.d.map((digit: any) => String(digit)).join('')
          } else {
            digitsStr = String(val.d || '0')
          }

          const sign = val.s === -1 ? '-' : ''
          const exponent = Number(val.e) || 0

          // In Decimal.js format:
          // e = number of digits before decimal point - 1
          // So if e = 2, we have 3 digits before decimal: d[0]d[1]d[2]
          // For 318 with e=2: digits = "318", which is correct

          // If exponent is negative, we need decimal point
          if (exponent < 0) {
            const absExp = Math.abs(exponent)
            if (digitsStr.length <= absExp) {
              const zeros = '0'.repeat(absExp - digitsStr.length + 1)
              return `${sign}0.${zeros}${digitsStr}`
            } else {
              const pointPos = digitsStr.length + exponent // exponent is negative
              return `${sign}${digitsStr.slice(0, pointPos)}.${digitsStr.slice(pointPos)}`
            }
          } else {
            // e represents digits before decimal - 1
            // So for e=2, we have 3 digits total
            // The number is just the digits as-is
            return `${sign}${digitsStr}`
          }
        } catch (e) {
          // Fallback to string representation
          return String(val)
        }
      }
      return null
    }

    const toSerializable = (val: any): any => {
      if (typeof val === 'bigint') return val.toString()
      if (val instanceof Date) return val.toISOString()
      // Node Buffer (e.g., binary/blob)
      if (typeof Buffer !== 'undefined' && Buffer.isBuffer?.(val)) return val.toString('base64')

      // Check for Prisma Decimal format (s, e, d)
      const decimalStr = convertDecimal(val)
      if (decimalStr !== null) {
        return decimalStr
      }

      if (Array.isArray(val)) return val.map(toSerializable)
      if (val && typeof val === 'object') {
        // Check if it's a Decimal object first
        const decimalStr = convertDecimal(val)
        if (decimalStr !== null) {
          return decimalStr
        }
        // Otherwise, recursively process object
        const out: any = {}
        for (const k of Object.keys(val)) out[k] = toSerializable(val[k])
        return out
      }
      return val
    }

    const safeRows = rows.map((r) => toSerializable(r))
    const columns = safeRows.length > 0 ? Object.keys(safeRows[0]) : []

    // Filter out ID columns from results as a safety net
    // This handles cases where the AI might still include IDs despite instructions
    const isIdColumn = (colName: string): boolean => {
      const lower = colName.toLowerCase()
      // Match common ID patterns: "id", "xxx_id", "xxxId", etc.
      return lower === 'id' ||
        lower.endsWith('_id') ||
        (lower.endsWith('id') && lower !== 'id' && !lower.endsWith('_id')) ||
        /Id$/.test(colName) // camelCase ending in Id (e.g., userId, companyId)
    }

    // Only filter if we have multiple columns (keep IDs if they're the only column)
    const filteredColumns = columns.length > 1
      ? columns.filter(col => !isIdColumn(col))
      : columns

    // Filter rows to only include non-ID columns
    const filteredRows = safeRows.map(row => {
      const filtered: any = {}
      filteredColumns.forEach(col => {
        if (row.hasOwnProperty(col)) {
          filtered[col] = row[col]
        }
      })
      return filtered
    })

    return NextResponse.json({
      success: true,
      data: {
        rows: filteredRows,
        columns: filteredColumns,
        sql: finalSql,
        ...(process.env.NODE_ENV !== "production" ? { companyId } : {}),
      },
    })
  } catch (err: any) {
    console.error('Error in ai-sql/query/route.ts:', err)
    const code = err?.code
    if (code === 'AI_CONFIG_ERROR') {
      return NextResponse.json({ success: false, error: "The AI assistant is temporarily unavailable. Please contact support." }, { status: 503 })
    }
    if (code === 'AI_RATE_LIMIT') {
      return NextResponse.json({ success: false, error: "The AI assistant is currently busy. Please try again in a moment." }, { status: 503 })
    }
    if (code === 'AI_SERVICE_ERROR') {
      return NextResponse.json({ success: false, error: "The AI assistant is temporarily unavailable. Please try again later." }, { status: 503 })
    }
    return NextResponse.json({ success: false, error: "Something went wrong. Please try again or rephrase your question." }, { status: 500 })
  }
}



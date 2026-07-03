import { ZodError } from "zod"

/**
 * Format Zod validation errors for client-side display
 */
export function formatZodError(error: ZodError) {
  const formattedErrors = error.errors.map((err) => {
    const field = err.path.length > 0 ? err.path.join('.') : 'general'
    return {
      field,
      message: err.message,
      code: err.code,
      path: err.path,
    }
  })

  // Create a user-friendly error message
  const fieldErrors = formattedErrors.reduce((acc, curr) => {
    acc[curr.field] = curr.message
    return acc
  }, {} as Record<string, string>)

  // Create a summary message
  const summaryMessage = formattedErrors.length === 1 
    ? formattedErrors[0].message
    : `${formattedErrors.length} validation errors found`

  return {
    type: 'validation',
    message: summaryMessage,
    errors: formattedErrors,
    fieldErrors,
    count: formattedErrors.length
  }
}

/**
 * Create a standardized API error response
 */
export function createErrorResponse(error: any, defaultMessage: string = "An error occurred") {
  console.error("API Error:", error)

  // Handle Zod validation errors
  if (error.name === "ZodError") {
    const formatted = formatZodError(error)
    return Response.json(
      {
        success: false,
        error: "Validation failed",
        message: formatted.message,
        details: formatted.errors,
        fieldErrors: formatted.fieldErrors,
        type: "validation"
      },
      { status: 400 }
    )
  }

  // Handle Prisma errors
  if (error.code) {
    switch (error.code) {
      case "P2002":
        const field = error.meta?.target?.[0] || "field"
        return Response.json(
          {
            success: false,
            error: `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`,
            message: `This ${field} is already in use`,
            type: "duplicate",
            field
          },
          { status: 400 }
        )
      
      case "P2025":
        return Response.json(
          {
            success: false,
            error: "Record not found",
            message: "The requested resource was not found",
            type: "not_found"
          },
          { status: 404 }
        )
      
      case "P2003":
        return Response.json(
          {
            success: false,
            error: "Foreign key constraint failed",
            message: "Cannot delete this record due to related data",
            type: "constraint"
          },
          { status: 400 }
        )
      
      default:
        return Response.json(
          {
            success: false,
            error: "Database error",
            message: error.message || defaultMessage,
            type: "database"
          },
          { status: 500 }
        )
    }
  }

  // Handle other known errors
  if (error.message) {
    return Response.json(
      {
        success: false,
        error: error.message,
        message: error.message,
        type: "general"
      },
      { status: 500 }
    )
  }

  // Default error response
  return Response.json(
    {
      success: false,
      error: defaultMessage,
      message: defaultMessage,
      type: "unknown"
    },
    { status: 500 }
  )
}

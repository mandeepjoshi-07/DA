const forbidden = [
  /;/, // multiple statements
  /--/,
  /\/\*/,
  /drop\b/i,
  /insert\b/i,
  /update\b/i,
  /delete\b/i,
  /alter\b/i,
  /create\b/i,
  /truncate\b/i,
  /into\s+outfile\b/i,
  /into\s+dumpfile\b/i,
  // Set operators — would let a query merge results from another tenant scope.
  /\bunion\b/i,
  /\bintersect\b/i,
  /\bexcept\b/i,
  // Inversion operators on companyId — would expose other tenants.
  // Match both camelCase (companyId) and snake_case (company_id) forms,
  // because ensureSafeSelect runs before snake→camel normalization.
  /\b(companyId|company_id)\b\s*(!=|<>)/i,
  /\b(companyId|company_id)\b\s+NOT\s+(IN|LIKE)\b/i,
  /\b(companyId|company_id)\b\s+IS\s+NULL\b/i,
  /\b(companyId|company_id)\b\s+IS\s+NOT\s+NULL\b/i,
]

export function ensureSafeSelect(sqlIn: string): { sql: string; requiresCompanyFilter: boolean } {
  let sql = String(sqlIn || "").trim()
  if (!sql) {
    throw new Error("We couldn't find your query. Please enter a question to search for data.")
  }

  // Strip trailing semicolon
  if (sql.endsWith(";")) sql = sql.slice(0, -1)

  if (!/^select\s+/i.test(sql)) {
    throw new Error("Sorry, we can only help you view data, not make changes. Please ask a question that starts with selecting or viewing information.")
  }
  
  // Check for unsafe SQL patterns and provide specific error messages
  for (const f of forbidden) {
    if (f.test(sql)) {
      let errorMessage = "We noticed your query tries to make changes to the data. "
      
      // Provide specific guidance based on the forbidden pattern
      if (/drop\b/i.test(sql)) {
        errorMessage += "Removing tables is not allowed. You can only view data, not delete it. Please ask a question to search or view information instead."
      } else if (/insert\b/i.test(sql)) {
        errorMessage += "Adding new data is not allowed. You can only view existing information. Please ask a question to search or view data instead."
      } else if (/update\b/i.test(sql)) {
        errorMessage += "Modifying data is not allowed. You can only view information. Please ask a question to search or view data instead."
      } else if (/delete\b/i.test(sql)) {
        errorMessage += "Deleting data is not allowed. You can only view information. Please ask a question to search or view data instead."
      } else if (/alter\b/i.test(sql)) {
        errorMessage += "Changing the database structure is not allowed. You can only view data. Please ask a question to search or view information instead."
      } else if (/create\b/i.test(sql)) {
        errorMessage += "Creating new tables is not allowed. You can only view existing data. Please ask a question to search or view information instead."
      } else if (/truncate\b/i.test(sql)) {
        errorMessage += "Clearing data is not allowed. You can only view information. Please ask a question to search or view data instead."
      } else if (/;/.test(sql)) {
        errorMessage += "Please ask one question at a time. You can only search for one thing per query."
      } else if (/--/.test(sql) || /\/\*/.test(sql)) {
        errorMessage += "Comments are not allowed in your query. Please ask your question directly."
      } else if (/\bunion\b|\bintersect\b|\bexcept\b/i.test(sql)) {
        errorMessage = "Combining results from multiple queries is not allowed. Please ask one focused question."
      } else if (/\b(companyId|company_id)\b\s*(!=|<>)|\b(companyId|company_id)\b\s+NOT\s+(IN|LIKE)\b|\b(companyId|company_id)\b\s+IS\s+(NOT\s+)?NULL\b/i.test(sql)) {
        errorMessage = "You can only view your own company's data. Please ask about information within your company."
      } else {
        errorMessage += "You can only view data, not make changes. Please ask a question to search or view information instead."
      }
      
      throw new Error(errorMessage)
    }
  }
  return { sql, requiresCompanyFilter: !(/\bcompany_id\b|\bcompanyId\b/i.test(sql)) }
}



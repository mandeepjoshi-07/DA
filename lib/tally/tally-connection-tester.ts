/**
 * Tally Connection Tester
 * Tests connections to Tally Gateway and ODBC
 */

import { TallyConnection } from "@/lib/services/account.service"

/**
 * Test Tally Gateway connection
 */
export async function testTallyGateway(connection: TallyConnection): Promise<{ success: boolean; message: string }> {
  try {
    if (!connection.host || !connection.port) {
      return { success: false, message: "Host and port are required for Tally Gateway" }
    }

    // Tally Gateway typically runs on port 9000
    // We'll try to connect via HTTP request to the Gateway API
    const url = `http://${connection.host}:${connection.port}`
    
    // Tally Gateway API endpoint for testing
    const testUrl = `${url}/api/test`
    
    try {
      // Try to fetch from Tally Gateway
      // Note: Tally Gateway uses a specific XML-based API
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000) // 5 second timeout

      const response = await fetch(testUrl, {
        method: "GET",
        signal: controller.signal,
        headers: {
          "Content-Type": "text/xml",
          "cache-control": "no-cache",
        },
      })

      clearTimeout(timeoutId)

      if (response.ok) {
        return { success: true, message: "Tally Gateway connection successful" }
      } else {
        // Try alternative: Direct XML request to Tally
        const tallyRequest = `<?xml version="1.0"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>TestConnection</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
    </DESC>
  </BODY>
</ENVELOPE>`

        const xmlResponse = await fetch(url, {
          method: "POST",
          body: tallyRequest,
          headers: {
            "Content-Type": "text/xml",
            "cache-control": "no-cache",
          },
          signal: controller.signal,
        })

        if (xmlResponse.ok || xmlResponse.status === 200) {
          return { success: true, message: "Tally Gateway connection successful" }
        }

        return { success: false, message: `Tally Gateway responded with status: ${xmlResponse.status}` }
      }
    } catch (fetchError: any) {
      if (fetchError.name === "AbortError") {
        return { success: false, message: "Connection timeout - Tally Gateway not responding" }
      }
      
      // Try TCP socket connection as fallback
      return { success: false, message: `Cannot connect to Tally Gateway: ${fetchError.message}` }
    }
  } catch (error: any) {
    return { success: false, message: `Error testing Tally Gateway: ${error.message}` }
  }
}

/**
 * Test ODBC connection
 * Note: ODBC connections require a database driver and cannot be tested directly from Node.js
 * without additional packages like 'odbc' or 'mssql'
 */
export async function testODBCConnection(connection: TallyConnection): Promise<{ success: boolean; message: string }> {
  try {
    if (!connection.host || !connection.port || !connection.database) {
      return { success: false, message: "Host, port, and database are required for ODBC connection" }
    }

    // ODBC connections typically require:
    // 1. A database driver (SQL Server, MySQL, etc.)
    // 2. Connection string
    // 3. Database credentials

    // Since we don't have ODBC driver installed, we'll do a basic connectivity test
    // For production, you would need to install 'odbc' package: npm install odbc
    
    // Basic TCP connection test
    const testUrl = `http://${connection.host}:${connection.port}`
    
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000)

      // Try to connect to the database server
      // This is a simplified test - actual ODBC would require driver
      const response = await fetch(testUrl, {
        method: "GET",
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      // If we get any response, the server is reachable
      // Note: This doesn't actually test the database connection
      return {
        success: true,
        message: "Database server is reachable. Note: Full ODBC test requires database driver.",
      }
    } catch (fetchError: any) {
      if (fetchError.name === "AbortError") {
        return { success: false, message: "Connection timeout - Database server not responding" }
      }

      return {
        success: false,
        message: `Cannot connect to database server: ${fetchError.message}. Note: Full ODBC test requires 'odbc' package.`,
      }
    }
  } catch (error: any) {
    return { success: false, message: `Error testing ODBC connection: ${error.message}` }
  }
}

/**
 * Test local file connection
 */
export async function testLocalFileConnection(connection: TallyConnection): Promise<{ success: boolean; message: string }> {
  try {
    if (!connection.filePath) {
      return { success: false, message: "File path is required for local file connection" }
    }

    // Validate path format
    const pathPattern = /^[A-Za-z]:\\.*|^\/.*/
    if (!pathPattern.test(connection.filePath)) {
      return { success: false, message: "Invalid file path format" }
    }

    // Try to check if file/directory exists (server-side only)
    try {
      const fs = await import("fs/promises")
      const path = await import("path")

      const dir = path.dirname(connection.filePath)
      
      // Check if directory exists or can be created
      try {
        await fs.access(dir)
        return { success: true, message: "File path is valid and directory exists" }
      } catch {
        // Directory doesn't exist, but path format is valid
        return {
          success: true,
          message: "File path format is valid. Directory will be created on export.",
        }
      }
    } catch {
      // If fs import fails (browser environment), just validate format
      return {
        success: true,
        message: "File path format is valid",
      }
    }
  } catch (error: any) {
    return { success: false, message: `Error testing local file connection: ${error.message}` }
  }
}

/**
 * Test Tally connection based on connection type
 */
export async function testTallyConnection(
  connection: TallyConnection
): Promise<{ success: boolean; message: string }> {
  switch (connection.connectionType) {
    case "tally_gateway":
      return testTallyGateway(connection)

    case "odbc":
      return testODBCConnection(connection)

    case "local_file":
      return testLocalFileConnection(connection)

    case "xml_export":
    case "xml_import":
      // XML export/import doesn't require connection testing
      return { success: true, message: "XML export/import connection type doesn't require testing" }

    default:
      return { success: false, message: `Unknown connection type: ${connection.connectionType}` }
  }
}


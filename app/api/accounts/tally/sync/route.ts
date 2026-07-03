import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

/**
 * Combine two Tally XML responses into one
 */
function combineTallyXMLResponses(mastersXML: string, vouchersXML: string): string {
  try {
    // Extract TALLYMESSAGE from both XMLs
    const mastersMatch = mastersXML.match(/<TALLYMESSAGE>([\s\S]*?)<\/TALLYMESSAGE>/)
    const vouchersMatch = vouchersXML.match(/<TALLYMESSAGE>([\s\S]*?)<\/TALLYMESSAGE>/)
    
    let combinedContent = ""
    if (mastersMatch && mastersMatch[1]) {
      combinedContent += mastersMatch[1].trim()
    }
    if (vouchersMatch && vouchersMatch[1]) {
      if (combinedContent) {
        combinedContent += "\n"
      }
      combinedContent += vouchersMatch[1].trim()
    }
    
    if (!combinedContent) {
      // Fallback: try to extract DATA sections
      const mastersDataMatch = mastersXML.match(/<DATA>([\s\S]*?)<\/DATA>/)
      const vouchersDataMatch = vouchersXML.match(/<DATA>([\s\S]*?)<\/DATA>/)
      
      if (mastersDataMatch || vouchersDataMatch) {
        let dataContent = ""
        if (mastersDataMatch && mastersDataMatch[1]) {
          dataContent += mastersDataMatch[1].trim()
        }
        if (vouchersDataMatch && vouchersDataMatch[1]) {
          if (dataContent) {
            dataContent += "\n"
          }
          dataContent += vouchersDataMatch[1].trim()
        }
        
        if (dataContent) {
          combinedContent = dataContent
        }
      }
      
      // Last resort: concatenate full XMLs
      if (!combinedContent) {
        return mastersXML + "\n" + vouchersXML
      }
    }
    
    // Build combined XML
    let combinedXML = `<?xml version="1.0"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Masters</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
    </DESC>
    <DATA>
      <TALLYMESSAGE>
${combinedContent}
      </TALLYMESSAGE>
    </DATA>
  </BODY>
</ENVELOPE>`
    
    return combinedXML
  } catch (error) {
    console.error("[Sync API] Error combining XML:", error)
    // Fallback: just concatenate
    return mastersXML + "\n" + vouchersXML
  }
}

/**
 * Send XML to Tally Gateway
 */
async function sendXMLToTallyGateway(
  connection: any,
  xmlData: string
): Promise<{ success: boolean; message: string }> {
  try {
    if (!connection.host || !connection.port) {
      return { success: false, message: "Host and port are required" }
    }

    const url = `http://${connection.host}:${connection.port}`
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 30000) // 30 second timeout

    try {
      const response = await fetch(url, {
        method: "POST",
        body: xmlData,
        headers: {
          "Content-Type": "text/xml",
          "cache-control": "no-cache",
        },
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      if (response.ok) {
        const responseText = await response.text()
        return { success: true, message: "Data sent to Tally Gateway successfully" }
      } else {
        return {
          success: false,
          message: `Tally Gateway responded with status: ${response.status}`,
        }
      }
    } catch (fetchError: any) {
      clearTimeout(timeoutId)
      if (fetchError.name === "AbortError") {
        return { success: false, message: "Connection timeout - Tally Gateway not responding" }
      }
      return { success: false, message: `Failed to send data: ${fetchError.message}` }
    }
  } catch (error: any) {
    return { success: false, message: `Error sending to Tally Gateway: ${error.message}` }
  }
}

/**
 * Save XML to local file
 */
async function saveXMLToFile(filePath: string, xmlData: string): Promise<{ success: boolean; message: string }> {
  try {
    const fs = await import("fs/promises")
    const path = await import("path")

    // Ensure directory exists
    const dir = path.dirname(filePath)
    await fs.mkdir(dir, { recursive: true })

    // Write file
    await fs.writeFile(filePath, xmlData, "utf-8")

    return { success: true, message: `XML saved to ${filePath}` }
  } catch (error: any) {
    return { success: false, message: `Failed to save file: ${error.message}` }
  }
}

/**
 * Read XML from local file
 */
async function readXMLFromFile(filePath: string): Promise<{ success: boolean; data?: string; message: string }> {
  try {
    const fs = await import("fs/promises")

    const xmlData = await fs.readFile(filePath, "utf-8")
    return { success: true, data: xmlData, message: "File read successfully" }
  } catch (error: any) {
    return { success: false, message: `Failed to read file: ${error.message}` }
  }
}

// Async function to process sync job
async function processSyncJob(
  syncId: string,
  companyId: string,
  syncType: string,
  direction: string,
  connectionId: string | null,
  dateRange?: { from?: string; to?: string },
  reportType?: string
) {
  try {
    // Update status to in_progress
    await prisma.tallySync.update({
      where: { id: syncId },
      data: { status: "in_progress" },
    })

    let recordsSynced = 0
    let totalRecords = 0
    let errorMessage: string | null = null

    try {
      // Get connection if provided
      let connection = null
      if (connectionId) {
        connection = await prisma.tallyConnection.findFirst({
          where: { id: connectionId, companyId },
        })
      }

      if (direction === "export" || direction === "bidirectional") {
        // Export logic
        const {
          generateMasterDataXML,
          generateLedgerDataXML,
          generateVoucherDataXML,
          generateFullExportXML,
        } = await import("@/lib/tally/tally-xml-builder")

        let xmlData = ""

        if (syncType === "master") {
          xmlData = await generateMasterDataXML(companyId)
          const groups = await prisma.accountGroup.count({ where: { companyId } })
          const heads = await prisma.accountHead.count({ where: { companyId, isActive: true } })
          totalRecords = groups + heads
        } else if (syncType === "ledger") {
          xmlData = await generateLedgerDataXML(companyId)
          totalRecords = await prisma.accountHead.count({ where: { companyId, isActive: true } })
        } else if (syncType === "inventory") {
          // Inventory sync - export stock items
          // Note: We'll generate XML for inventory items, but Tally uses STOCKITEM format
          // For now, we'll export as a placeholder - full implementation requires STOCKITEM XML structure
          xmlData = "" // TODO: Implement inventory XML generation
          totalRecords = await prisma.inventoryItem.count({ where: { companyId, status: "active" } })
          console.log("[Sync API] Inventory export - placeholder (not yet fully implemented)")
        } else if (syncType === "reports") {
          // Reports export - generate report data in Tally format
          // Reports are read-only from Tally, so we only export our reports to Tally format
          xmlData = "" // TODO: Implement reports XML generation
          totalRecords = 0
          console.log("[Sync API] Reports export - placeholder (not yet fully implemented)")
        } else if (syncType === "voucher") {
          xmlData = await generateVoucherDataXML(companyId, dateRange)
          const where: any = { companyId, status: "approved" }
          if (dateRange?.from || dateRange?.to) {
            where.date = {}
            if (dateRange.from) where.date.gte = new Date(dateRange.from)
            if (dateRange.to) where.date.lte = new Date(dateRange.to)
          }
          totalRecords = await prisma.voucher.count({ where })
        } else if (syncType === "full") {
          xmlData = await generateFullExportXML(companyId, dateRange)
          const groups = await prisma.accountGroup.count({ where: { companyId } })
          const heads = await prisma.accountHead.count({ where: { companyId, isActive: true } })
          const where: any = { companyId, status: "approved" }
          if (dateRange?.from || dateRange?.to) {
            where.date = {}
            if (dateRange.from) where.date.gte = new Date(dateRange.from)
            if (dateRange.to) where.date.lte = new Date(dateRange.to)
          }
          const vouchers = await prisma.voucher.count({ where })
          totalRecords = groups + heads + vouchers
        }

        if (xmlData) {
          // Send to Tally based on connection type
          if (connection) {
            if (connection.connectionType === "tally_gateway") {
              const result = await sendXMLToTallyGateway(connection, xmlData)
              if (!result.success) {
                throw new Error(result.message)
              }
            } else if (connection.connectionType === "local_file" && connection.filePath) {
              const result = await saveXMLToFile(connection.filePath, xmlData)
              if (!result.success) {
                throw new Error(result.message)
              }
            }
            // For xml_export type, XML is just generated (can be downloaded)
          }

          recordsSynced = totalRecords
        }
      }

      if (direction === "import" || direction === "bidirectional") {
        // Import logic
        let xmlData = ""

        if (connection) {
          if (connection.connectionType === "tally_gateway") {
            // Request XML from Tally Gateway - Use standard Tally export request format
            // Tally Gateway expects a specific format to export data
            // For "full" sync type, we need to make two separate requests
            // Tally Gateway doesn't support "All Data" in a single request
            if (syncType === "full") {
              console.log("[Sync API] Full sync requested - making multiple requests to Tally Gateway")
              
              // Export masters first
              let mastersRequestXML = `<?xml version="1.0"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Masters</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
    </DESC>
  </BODY>
</ENVELOPE>`

              // Then export vouchers
              let vouchersRequestXML = `<?xml version="1.0"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>All Vouchers</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>`
              
              // Also export inventory if available
              let inventoryRequestXML = `<?xml version="1.0"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>List of Stock Items</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
    </DESC>
  </BODY>
</ENVELOPE>`
              
              if (dateRange?.from || dateRange?.to) {
                if (dateRange.from) {
                  const fromDate = new Date(dateRange.from)
                  const fromDateStr = `${String(fromDate.getDate()).padStart(2, '0')}-${String(fromDate.getMonth() + 1).padStart(2, '0')}-${fromDate.getFullYear()}`
                  vouchersRequestXML += `
        <SVFROMDATE>${fromDateStr}</SVFROMDATE>`
                }
                if (dateRange.to) {
                  const toDate = new Date(dateRange.to)
                  const toDateStr = `${String(toDate.getDate()).padStart(2, '0')}-${String(toDate.getMonth() + 1).padStart(2, '0')}-${toDate.getFullYear()}`
                  vouchersRequestXML += `
        <SVTODATE>${toDateStr}</SVTODATE>`
                }
              }
              
              vouchersRequestXML += `
      </STATICVARIABLES>
    </DESC>
  </BODY>
</ENVELOPE>`

              const url = `http://${connection.host}:${connection.port}`
              
              // Make first request for masters
              console.log("[Sync API] Requesting masters from Tally Gateway...")
              let mastersXML = ""
              try {
                const mastersController = new AbortController()
                const mastersTimeoutId = setTimeout(() => mastersController.abort(), 30000)
                
                const mastersResponse = await fetch(url, {
                  method: "POST",
                  body: mastersRequestXML,
                  headers: {
                    "Content-Type": "text/xml",
                    "cache-control": "no-cache",
                  },
                  signal: mastersController.signal,
                })
                
                clearTimeout(mastersTimeoutId)
                
                if (mastersResponse.ok) {
                  mastersXML = await mastersResponse.text()
                  
                  // Log response preview for debugging
                  const responsePreview = mastersXML.substring(0, 500)
                  console.log("[Sync API] Masters response preview:", responsePreview)
                  
                  // Validate masters response - check for configuration prompts
                  if (mastersXML.includes("<LONGPROMPT>") || mastersXML.includes("<IMPORTFORMAT>") || mastersXML.includes("<IMPORTPATH>")) {
                    console.error("[Sync API] Tally Gateway configuration prompt detected")
                    console.error("[Sync API] Full response:", mastersXML.substring(0, 2000))
                    
                    // Extract all prompt messages
                    const promptMatches = mastersXML.match(/<LONGPROMPT[^>]*>([^<]+)<\/LONGPROMPT>/gi) || []
                    const prompts = promptMatches.map(m => {
                      const match = m.match(/<LONGPROMPT[^>]*>([^<]+)/i)
                      return match ? match[1].trim() : ""
                    }).filter(p => p)
                    
                    // Extract IMPORTFORMAT value
                    const importFormatMatch = mastersXML.match(/<IMPORTFORMAT>([^<]*)<\/IMPORTFORMAT>/i)
                    const importFormat = importFormatMatch ? importFormatMatch[1].trim() : ""
                    
                    // Check if this is an import configuration prompt (common issue)
                    const isImportPrompt = mastersXML.includes("<IMPORTFORMAT>") || mastersXML.includes("<IMPORTPATH>") || mastersXML.includes("<IMPORTFILE>")
                    
                    let specificGuidance = ""
                    if (isImportPrompt) {
                      specificGuidance = `\n\n⚠️ IMPORTANT: Tally Gateway is asking for IMPORT configuration during EXPORT request.\n` +
                        `This usually means Tally Gateway settings need to be configured:\n\n` +
                        `SOLUTION:\n` +
                        `1. In TallyPrime, go to Exchange > Data Synchronization\n` +
                        `2. Look for "Import Format" or "File Format" settings\n` +
                        `3. Set "Import Format" to "XML" or leave it as default\n` +
                        `4. Ensure "TallyPrime acts as" is set to "Server" or "Both"\n` +
                        `5. Check if there are any import/export path settings that need configuration\n` +
                        `6. Save all settings and restart TallyPrime\n` +
                        `7. Ensure a company is loaded in TallyPrime\n` +
                        `8. Try the sync again\n\n` +
                        `If the issue persists, Tally Gateway may need to be reconfigured or TallyPrime may need to be updated.`
                    } else if (prompts.some(p => p.toLowerCase().includes("file format"))) {
                      specificGuidance = `\n\nSPECIFIC FIX FOR "File Format" PROMPT:\n` +
                        `1. In TallyPrime, go to Exchange > Data Synchronization\n` +
                        `2. Look for "File Format" or "Export Format" setting\n` +
                        `3. Set it to "XML" or "$$SysName:XML"\n` +
                        `4. Save the configuration\n` +
                        `5. Ensure "TallyPrime acts as" is set to "Server" or "Both"\n` +
                        `6. Restart TallyPrime if needed\n` +
                        `7. Try the sync again`
                    }
                    
                    const promptSummary = prompts.length > 0 ? prompts.join(", ") : "Configuration required"
                    
                    throw new Error(
                      `Tally Gateway returned a configuration prompt for masters export.\n` +
                      `Prompts detected: ${promptSummary}\n` +
                      `Import Format: ${importFormat || "(empty - needs configuration)"}\n\n` +
                      `Please configure Tally Gateway settings in TallyPrime: ` +
                      `Go to Exchange > Data Synchronization and ensure the Gateway is properly configured.${specificGuidance}`
                    )
                  }
                  
                  // Check if response contains actual data
                  if (!mastersXML.includes("<TALLYMESSAGE>") && !mastersXML.includes("<GROUP>") && !mastersXML.includes("<LEDGER>")) {
                    console.warn("[Sync API] Masters response may not contain valid data")
                    console.warn("[Sync API] Response content:", mastersXML.substring(0, 1000))
                    
                    // Check if it's an error response
                    if (mastersXML.includes("<STATUS>") && mastersXML.includes("-1")) {
                      throw new Error("Tally Gateway returned an error status. Please check Tally Gateway configuration and ensure a company is loaded in TallyPrime.")
                    }
                  }
                  
                  console.log("[Sync API] Masters export successful, length:", mastersXML.length)
                } else {
                  const errorText = await mastersResponse.text().catch(() => "Unable to read error response")
                  console.error("[Sync API] Masters export HTTP error:", {
                    status: mastersResponse.status,
                    statusText: mastersResponse.statusText,
                    response: errorText.substring(0, 500)
                  })
                  throw new Error(`Masters export failed with status ${mastersResponse.status}: ${mastersResponse.statusText}`)
                }
              } catch (mastersError: any) {
                console.error("[Sync API] Masters export error:", mastersError)
                throw new Error(`Failed to export masters: ${mastersError.message}`)
              }
              
              // Make second request for vouchers
              console.log("[Sync API] Requesting vouchers from Tally Gateway...")
              let vouchersXML = ""
              try {
                const vouchersController = new AbortController()
                const vouchersTimeoutId = setTimeout(() => vouchersController.abort(), 30000)
                
                const vouchersResponse = await fetch(url, {
                  method: "POST",
                  body: vouchersRequestXML,
                  headers: {
                    "Content-Type": "text/xml",
                    "cache-control": "no-cache",
                  },
                  signal: vouchersController.signal,
                })
                
                clearTimeout(vouchersTimeoutId)
                
                if (vouchersResponse.ok) {
                  vouchersXML = await vouchersResponse.text()
                  
                  // Log response preview for debugging
                  const responsePreview = vouchersXML.substring(0, 500)
                  console.log("[Sync API] Vouchers response preview:", responsePreview)
                  
                  // Validate vouchers response - check for configuration prompts
                  if (vouchersXML.includes("<LONGPROMPT>") || vouchersXML.includes("<IMPORTFORMAT>") || vouchersXML.includes("<IMPORTPATH>")) {
                    console.error("[Sync API] Tally Gateway configuration prompt detected")
                    console.error("[Sync API] Full response:", vouchersXML.substring(0, 2000))
                    
                    // Extract prompt message if available
                    let promptMessage = "Tally Gateway requires configuration"
                    if (vouchersXML.includes("<LONGPROMPT>")) {
                      const promptMatch = vouchersXML.match(/<LONGPROMPT[^>]*>([^<]+)/i)
                      if (promptMatch) {
                        promptMessage = promptMatch[1].trim()
                      }
                    }
                    
                    // Check for specific "File Format" prompt
                    let specificGuidance = ""
                    if (promptMessage.toLowerCase().includes("file format") || vouchersXML.includes("File Format")) {
                      specificGuidance = `\n\nSPECIFIC FIX FOR "File Format" PROMPT:\n` +
                        `1. In TallyPrime, go to Exchange > Data Synchronization\n` +
                        `2. Look for "File Format" or "Export Format" setting\n` +
                        `3. Set it to "XML" or "$$SysName:XML"\n` +
                        `4. Save the configuration\n` +
                        `5. Ensure "TallyPrime acts as" is set to "Server" or "Both"\n` +
                        `6. Restart TallyPrime if needed\n` +
                        `7. Try the sync again`
                    }
                    
                    throw new Error(
                      `Tally Gateway returned a configuration prompt for vouchers export. ` +
                      `Please configure Tally Gateway settings in TallyPrime: ` +
                      `Go to Exchange > Data Synchronization and ensure the Gateway is properly configured. ` +
                      `Prompt: ${promptMessage}${specificGuidance}`
                    )
                  }
                  
                  // Check if response contains actual data
                  if (!vouchersXML.includes("<TALLYMESSAGE>") && !vouchersXML.includes("<VOUCHER>")) {
                    console.warn("[Sync API] Vouchers response may not contain valid data")
                    console.warn("[Sync API] Response content:", vouchersXML.substring(0, 1000))
                    
                    // Check if it's an error response
                    if (vouchersXML.includes("<STATUS>") && vouchersXML.includes("-1")) {
                      throw new Error("Tally Gateway returned an error status. Please check Tally Gateway configuration and ensure a company is loaded in TallyPrime.")
                    }
                  }
                  
                  console.log("[Sync API] Vouchers export successful, length:", vouchersXML.length)
                } else {
                  const errorText = await vouchersResponse.text().catch(() => "Unable to read error response")
                  console.error("[Sync API] Vouchers export HTTP error:", {
                    status: vouchersResponse.status,
                    statusText: vouchersResponse.statusText,
                    response: errorText.substring(0, 500)
                  })
                  throw new Error(`Vouchers export failed with status ${vouchersResponse.status}: ${vouchersResponse.statusText}`)
                }
              } catch (vouchersError: any) {
                console.error("[Sync API] Vouchers export error:", vouchersError)
                // If vouchers fail but masters succeed, continue with masters only
                if (mastersXML) {
                  console.warn("[Sync API] Vouchers export failed, continuing with masters only")
                  xmlData = mastersXML
                } else {
                  throw new Error(`Failed to export vouchers: ${vouchersError.message}`)
                }
              }
              
              // Try to export inventory (optional - may not be available in all Tally setups)
              let inventoryXML = ""
              try {
                const inventoryController = new AbortController()
                const inventoryTimeoutId = setTimeout(() => inventoryController.abort(), 30000)
                
                const inventoryResponse = await fetch(url, {
                  method: "POST",
                  body: inventoryRequestXML,
                  headers: {
                    "Content-Type": "text/xml",
                    "cache-control": "no-cache",
                  },
                  signal: inventoryController.signal,
                })
                
                clearTimeout(inventoryTimeoutId)
                
                if (inventoryResponse.ok) {
                  inventoryXML = await inventoryResponse.text()
                  if (!inventoryXML.includes("<LONGPROMPT>") && !inventoryXML.includes("<IMPORTFORMAT>")) {
                    console.log("[Sync API] Inventory export successful, length:", inventoryXML.length)
                  } else {
                    console.warn("[Sync API] Inventory export returned configuration prompt - skipping")
                    inventoryXML = ""
                  }
                } else {
                  console.warn("[Sync API] Inventory export failed with status:", inventoryResponse.status, "- continuing without inventory")
                }
              } catch (inventoryError: any) {
                console.warn("[Sync API] Inventory export error (non-critical):", inventoryError.message)
                // Inventory is optional, so we continue even if it fails
              }
              
              // Combine all XML responses (masters, vouchers, and optionally inventory)
              if (mastersXML && vouchersXML) {
                console.log("[Sync API] Combining masters and vouchers XML...")
                xmlData = combineTallyXMLResponses(mastersXML, vouchersXML)
                
                // Add inventory if available
                if (inventoryXML) {
                  console.log("[Sync API] Adding inventory XML to combined data...")
                  xmlData = combineTallyXMLResponses(xmlData, inventoryXML)
                }
                
                console.log("[Sync API] Combined XML length:", xmlData.length)
              } else if (mastersXML) {
                console.warn("[Sync API] Using masters XML only (vouchers export failed)")
                xmlData = mastersXML
                if (inventoryXML) {
                  xmlData = combineTallyXMLResponses(xmlData, inventoryXML)
                }
              } else if (vouchersXML) {
                console.warn("[Sync API] Using vouchers XML only (masters export failed)")
                xmlData = vouchersXML
                if (inventoryXML) {
                  xmlData = combineTallyXMLResponses(xmlData, inventoryXML)
                }
              } else {
                throw new Error("Both masters and vouchers export failed")
              }
            } else if (syncType === "inventory") {
              // Request inventory masters from Tally
              const exportId = "List of Stock Items"
              var requestXML = `<?xml version="1.0"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>${exportId}</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
    </DESC>
  </BODY>
</ENVELOPE>`
            } else if (syncType === "reports" && reportType) {
              // Request specific report from Tally
              // Map report types to Tally report names
              const reportNameMap: Record<string, string> = {
                "day-book": "Day Book",
                "trial-balance": "Trial Balance",
                "ledger-vouchers": "Ledger Vouchers",
                "ledger-outstandings": "Ledger Outstandings",
                "bills-payable": "Bills Payable",
                "bills-receivable": "Bills Receivable",
                "group-outstandings": "Group Outstandings",
              }
              
              const tallyReportName = reportNameMap[reportType] || reportType
              
              var requestXML = `<?xml version="1.0"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>${tallyReportName}</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>`
              
              // Add date range for reports that support it
              if (dateRange?.from || dateRange?.to) {
                if (dateRange.from) {
                  const fromDate = new Date(dateRange.from)
                  const fromDateStr = `${String(fromDate.getDate()).padStart(2, '0')}-${String(fromDate.getMonth() + 1).padStart(2, '0')}-${fromDate.getFullYear()}`
                  requestXML += `
        <SVFROMDATE>${fromDateStr}</SVFROMDATE>`
                }
                if (dateRange.to) {
                  const toDate = new Date(dateRange.to)
                  const toDateStr = `${String(toDate.getDate()).padStart(2, '0')}-${String(toDate.getMonth() + 1).padStart(2, '0')}-${toDate.getFullYear()}`
                  requestXML += `
        <SVTODATE>${toDateStr}</SVTODATE>`
                }
              }
              
              requestXML += `
      </STATICVARIABLES>
    </DESC>
  </BODY>
</ENVELOPE>`
            } else {
              // For master, ledger, or voucher sync, use standard format
              let exportId = "All Masters"
              if (syncType === "ledger") {
                exportId = "All Ledgers"
              } else if (syncType === "voucher") {
                exportId = "All Vouchers"
              } else if (syncType === "master") {
                exportId = "All Masters"
              }
              
              var requestXML = `<?xml version="1.0"?>
<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Data</TYPE>
    <ID>${exportId}</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>`

            // Add date range if provided (only for vouchers)
            if (syncType === "voucher" && (dateRange?.from || dateRange?.to)) {
              if (dateRange.from) {
                const fromDate = new Date(dateRange.from)
                const fromDateStr = `${String(fromDate.getDate()).padStart(2, '0')}-${String(fromDate.getMonth() + 1).padStart(2, '0')}-${fromDate.getFullYear()}`
                requestXML += `
        <SVFROMDATE>${fromDateStr}</SVFROMDATE>`
              }
              if (dateRange.to) {
                const toDate = new Date(dateRange.to)
                const toDateStr = `${String(toDate.getDate()).padStart(2, '0')}-${String(toDate.getMonth() + 1).padStart(2, '0')}-${toDate.getFullYear()}`
                requestXML += `
        <SVTODATE>${toDateStr}</SVTODATE>`
              }
            }

            requestXML += `
      </STATICVARIABLES>
    </DESC>
  </BODY>
</ENVELOPE>`
            }

            // requestXML is now ready - no TDL tags needed for Tally Gateway
            // Tally Gateway uses standard export format without TDL COLLECTION tags

            const url = `http://${connection.host}:${connection.port}`
            const controller = new AbortController()
            const timeoutId = setTimeout(() => controller.abort(), 30000)

            try {
              const response = await fetch(url, {
                method: "POST",
                body: requestXML,
                headers: {
                  "Content-Type": "text/xml",
                  "cache-control": "no-cache",
                },
                signal: controller.signal,
              })

              clearTimeout(timeoutId)

              if (response.ok) {
                xmlData = await response.text()
                
                // Log response preview for debugging
                const responsePreview = xmlData.substring(0, 500)
                console.log("[Sync API] Tally Gateway response preview:", responsePreview)
                
                // Check if response is a prompt/error instead of actual data
                if (xmlData.includes("<LONGPROMPT>") || xmlData.includes("<IMPORTFORMAT>") || xmlData.includes("<IMPORTPATH>")) {
                  console.error("[Sync API] Tally Gateway configuration prompt detected")
                  console.error("[Sync API] Full response:", xmlData.substring(0, 2000))
                  
                  // Extract prompt message if available
                  let promptMessage = "Tally Gateway requires configuration"
                  if (xmlData.includes("<LONGPROMPT>")) {
                    const promptMatch = xmlData.match(/<LONGPROMPT[^>]*>([^<]+)/i)
                    if (promptMatch) {
                      promptMessage = promptMatch[1].trim()
                    }
                  }
                  
                  // Check for specific "File Format" prompt
                  let specificGuidance = ""
                  if (promptMessage.toLowerCase().includes("file format") || xmlData.includes("File Format")) {
                    specificGuidance = `\n\nSPECIFIC FIX FOR "File Format" PROMPT:\n` +
                      `1. In TallyPrime, go to Exchange > Data Synchronization\n` +
                      `2. Look for "File Format" or "Export Format" setting\n` +
                      `3. Set it to "XML" or "$$SysName:XML"\n` +
                      `4. Save the configuration\n` +
                      `5. Ensure "TallyPrime acts as" is set to "Server" or "Both"\n` +
                      `6. Restart TallyPrime if needed\n` +
                      `7. Try the sync again`
                  }
                  
                  throw new Error(
                    `Tally Gateway returned a configuration prompt instead of data. ` +
                    `Please configure Tally Gateway settings in TallyPrime: ` +
                    `Go to Exchange > Data Synchronization and ensure: ` +
                    `1. TallyPrime is acting as "Server" or "Both" ` +
                    `2. Port is configured correctly (default: 9000) ` +
                    `3. A company is loaded in TallyPrime ` +
                    `Prompt: ${promptMessage}${specificGuidance}`
                  )
                }
                
                // Check if response contains actual data
                if (!xmlData.includes("<TALLYMESSAGE>") && !xmlData.includes("<COLLECTION>") && !xmlData.includes("<GROUP>") && !xmlData.includes("<LEDGER>") && !xmlData.includes("<VOUCHER>")) {
                  console.warn("[Sync API] Response may not contain valid data")
                  console.warn("[Sync API] Response content:", xmlData.substring(0, 1000))
                  
                  // Check if it's an error response
                  if (xmlData.includes("<STATUS>") && xmlData.includes("-1")) {
                    throw new Error("Tally Gateway returned an error status. Please check Tally Gateway configuration and ensure a company is loaded in TallyPrime.")
                  }
                  
                  throw new Error("Tally Gateway response does not contain valid data. Response may be empty or in unexpected format. Please check Tally Gateway configuration.")
                }
              } else {
                const errorText = await response.text().catch(() => "Unable to read error response")
                console.error("[Sync API] Tally Gateway HTTP error:", {
                  status: response.status,
                  statusText: response.statusText,
                  response: errorText.substring(0, 500)
                })
                throw new Error(`Tally Gateway responded with status ${response.status}: ${response.statusText}`)
              }
            } catch (fetchError: any) {
              clearTimeout(timeoutId)
              throw new Error(
                fetchError.name === "AbortError"
                  ? "Connection timeout"
                  : `Failed to fetch from Tally Gateway: ${fetchError.message}`
              )
            }
          } else if (connection.connectionType === "local_file" && connection.filePath) {
            const result = await readXMLFromFile(connection.filePath)
            if (!result.success || !result.data) {
              throw new Error(result.message)
            }
            xmlData = result.data
          } else {
            throw new Error("Import requires XML data or a valid connection")
          }
        } else {
          throw new Error("Import requires a connection to fetch data from Tally")
        }

        if (xmlData) {
          const { importGroups, importLedgers, importVouchers, parseTallyXML } = await import(
            "@/lib/tally/tally-xml-parser"
          )

          // Get user ID for voucher creation (use first admin user as fallback)
          const adminUser = await prisma.user.findFirst({
            where: { companyId },
            orderBy: { createdAt: "asc" },
          })
          const createdById = adminUser?.id || ""

          const parsed = await parseTallyXML(xmlData)
          totalRecords = parsed.totalRecords

          if (syncType === "master" || syncType === "full") {
            const groupsResult = await importGroups(companyId, xmlData)
            const ledgersResult = await importLedgers(companyId, xmlData)
            recordsSynced += groupsResult.imported + ledgersResult.imported
          }

          if (syncType === "ledger") {
            const ledgersResult = await importLedgers(companyId, xmlData)
            recordsSynced += ledgersResult.imported
          }

          if (syncType === "inventory" || syncType === "full") {
            // Import inventory (Stock Items, Units) from Tally XML
            // Check if XML contains inventory data
            if (xmlData.includes("<STOCKITEM") || xmlData.includes("<UNIT")) {
              console.log("[Sync API] Found inventory data in XML, attempting import...")
              // TODO: Implement full inventory import parser
              // For now, count and log
              const stockItemMatches = (xmlData.match(/<STOCKITEM/g) || []).length
              const unitMatches = (xmlData.match(/<UNIT/g) || []).length
              const inventoryCount = stockItemMatches + unitMatches
              recordsSynced += inventoryCount
              console.log(`[Sync API] Found ${stockItemMatches} stock items and ${unitMatches} units in XML`)
              console.log("[Sync API] Note: Full inventory import parser not yet implemented")
            } else if (syncType === "inventory") {
              console.warn("[Sync API] No inventory data found in XML response")
            }
          }

          if (syncType === "reports") {
            // Reports are read-only from Tally - we export our reports to Tally format
            // For import direction, we just log that reports were received
            console.log("[Sync API] Reports sync - reports are read-only, data received for reference")
            // Count report entries if present
            const reportEntries = (xmlData.match(/<ROW/g) || []).length
            recordsSynced = reportEntries
            console.log(`[Sync API] Found ${reportEntries} report entries in XML`)
          }

          if (syncType === "voucher" || syncType === "full") {
            if (createdById) {
              const vouchersResult = await importVouchers(companyId, createdById, xmlData)
              recordsSynced += vouchersResult.imported
            }
          }
        }
      }

      // Update sync as completed
      await prisma.tallySync.update({
        where: { id: syncId },
        data: {
          status: "completed",
          recordsSynced,
          totalRecords,
          lastSyncDate: new Date(),
        },
      })
    } catch (error: any) {
      // Update sync as failed
      errorMessage = error.message || "Sync failed"
      await prisma.tallySync.update({
        where: { id: syncId },
        data: {
          status: "failed",
          errorMessage,
        },
      })
    }
  } catch (error) {
    console.error(`Error in sync job processor for ${syncId}:`, error)
    // Try to update status to failed
    try {
      await prisma.tallySync.update({
        where: { id: syncId },
        data: {
          status: "failed",
          errorMessage: "Internal error processing sync job",
        },
      })
    } catch (updateError) {
      console.error(`Failed to update sync status for ${syncId}:`, updateError)
    }
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "20")
    const status = searchParams.get("status")
    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      companyId: user.companyId,
    }

    // Add status filter if provided and not "all"
    if (status && status !== "all") {
      where.status = status
    }

    const [syncs, total] = await Promise.all([
      prisma.tallySync.findMany({
        where,
        include: {
          connection: {
            select: {
              id: true,
              connectionName: true,
              connectionType: true,
            },
          },
        },
        orderBy: {
          syncDate: "desc",
        },
        skip,
        take: limit,
      }),
      prisma.tallySync.count({
        where,
      }),
    ])

    return NextResponse.json({
      success: true,
      data: syncs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("Error fetching Tally sync history:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch Tally sync history" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { connectionId, syncType, direction, dateRange, reportType } = body
    
    // Ensure reportType is defined (default to undefined if not provided)
    const finalReportType = reportType || undefined

    // Validate required fields
    if (!syncType || !direction) {
      return NextResponse.json(
        { success: false, error: "Sync type and direction are required" },
        { status: 400 }
      )
    }

    // Validate sync type
    const validSyncTypes = ["master", "voucher", "ledger", "inventory", "reports", "full"]
    if (!validSyncTypes.includes(syncType)) {
      return NextResponse.json(
        { success: false, error: "Invalid sync type" },
        { status: 400 }
      )
    }

    // Validate direction
    const validDirections = ["export", "import", "bidirectional"]
    if (!validDirections.includes(direction)) {
      return NextResponse.json(
        { success: false, error: "Invalid direction" },
        { status: 400 }
      )
    }

    // Get connection if provided
    let connection = null
    if (connectionId) {
      connection = await prisma.tallyConnection.findFirst({
        where: {
          id: connectionId,
          companyId: user.companyId,
          isActive: true,
        },
      })

      if (!connection) {
        return NextResponse.json(
          { success: false, error: "Tally connection not found or inactive" },
          { status: 404 }
        )
      }
    }

    // Create sync record
    const sync = await prisma.tallySync.create({
      data: {
        connectionId: connectionId || null,
        companyId: user.companyId,
        syncType,
        direction,
        status: "pending",
        recordsSynced: 0,
        totalRecords: 0,
      },
    })

    // Process sync asynchronously (fire and forget)
    processSyncJob(sync.id, user.companyId, syncType, direction, connectionId || null, dateRange, finalReportType).catch((error) => {
      console.error(`Error processing sync job ${sync.id}:`, error)
    })

    return NextResponse.json({
      success: true,
      data: sync,
      message: "Sync job started successfully",
    })
  } catch (error) {
    console.error("Error creating Tally sync:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create Tally sync" },
      { status: 500 }
    )
  }
}


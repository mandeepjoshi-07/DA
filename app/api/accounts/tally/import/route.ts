import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import { importGroups, importLedgers, importVouchers, parseTallyXML } from "@/lib/tally/tally-xml-parser"

// Async function to process import
async function processImport(syncId: string, companyId: string, createdById: string, xmlData: string, syncType: string) {
  console.log(`[processImport] Starting import for sync ${syncId}`)
  console.log(`[processImport] Company ID: ${companyId}`)
  console.log(`[processImport] Sync type: ${syncType}`)
  console.log(`[processImport] XML data length: ${xmlData.length}`)
  
  try {
    let recordsSynced = 0
    let totalRecords = 0
    let errorMessage: string | null = null

    try {
      // Validate XML data
      if (!xmlData || xmlData.trim().length === 0) {
        throw new Error("XML data is empty")
      }

      // Parse XML to get statistics
      console.log(`[processImport] Parsing XML...`)
      const parsedData = await parseTallyXML(xmlData)
      totalRecords = parsedData.totalRecords
      console.log(`[processImport] Parsed ${totalRecords} total records`)

      // Import based on sync type
      if (syncType === "master" || syncType === "full") {
        console.log(`[processImport] Importing groups and ledgers...`)
        const groupsResult = await importGroups(companyId, xmlData)
        const ledgersResult = await importLedgers(companyId, xmlData)
        recordsSynced += groupsResult.imported + ledgersResult.imported
        console.log(`[processImport] Groups: ${groupsResult.imported}, Ledgers: ${ledgersResult.imported}`)
      }

      if (syncType === "voucher" || syncType === "full") {
        console.log(`[processImport] Importing vouchers...`)
        const vouchersResult = await importVouchers(companyId, createdById, xmlData)
        recordsSynced += vouchersResult.imported
        console.log(`[processImport] Vouchers: ${vouchersResult.imported}`)
      }

      console.log(`[processImport] Total records synced: ${recordsSynced} of ${totalRecords}`)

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
      
      console.log(`[processImport] Import completed successfully for sync ${syncId}`)
    } catch (error: any) {
      errorMessage = error.message || "Import failed"
      console.error(`[processImport] Import error for sync ${syncId}:`, error)
      console.error(`[processImport] Error message:`, errorMessage)
      console.error(`[processImport] Error stack:`, error.stack)
      
      await prisma.tallySync.update({
        where: { id: syncId },
        data: {
          status: "failed",
          errorMessage,
        },
      })
    }
  } catch (error) {
    console.error(`[processImport] Fatal error in import processor for ${syncId}:`, error)
    try {
      await prisma.tallySync.update({
        where: { id: syncId },
        data: {
          status: "failed",
          errorMessage: "Internal error processing import",
        },
      })
    } catch (updateError) {
      console.error(`[processImport] Failed to update import status for ${syncId}:`, updateError)
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { xmlData, connectionId, syncType } = body

    if (!xmlData) {
      return NextResponse.json(
        { success: false, error: "XML data is required" },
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

    // XML will be parsed and imported in background process

    // Create sync record
    const sync = await prisma.tallySync.create({
      data: {
        connectionId: connectionId || null,
        companyId: user.companyId,
        syncType: syncType || "full",
        direction: "import",
        status: "in_progress",
        recordsSynced: 0,
        totalRecords: 0,
      },
    })

    // Process import asynchronously
    processImport(sync.id, user.companyId, user.id, xmlData, syncType || "full").catch((error) => {
      console.error(`Error processing import for sync ${sync.id}:`, error)
    })

    return NextResponse.json({
      success: true,
      data: {
        sync,
        imported: { recordsCount: 0, totalRecords: 0 }, // Will be updated in background
      },
      message: "Import job started successfully",
    })
  } catch (error) {
    console.error("Error importing from Tally:", error)
    return NextResponse.json(
      { success: false, error: "Failed to import from Tally" },
      { status: 500 }
    )
  }
}



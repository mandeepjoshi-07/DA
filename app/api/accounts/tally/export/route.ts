import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"
import {
  generateMasterDataXML,
  generateVoucherDataXML,
  generateFullExportXML,
} from "@/lib/tally/tally-xml-builder"

// Async function to process export
async function processExport(
  syncId: string,
  companyId: string,
  syncType: string,
  dateRange?: { from?: string; to?: string },
  connectionId?: string
) {
  try {
    let recordsSynced = 0
    let totalRecords = 0
    let errorMessage: string | null = null
    let xmlData = ""

    try {
      if (syncType === "master") {
        // Export master data only
        xmlData = await generateMasterDataXML(companyId)
        const groups = await prisma.accountGroup.count({ where: { companyId } })
        const heads = await prisma.accountHead.count({ where: { companyId, isActive: true } })
        recordsSynced = groups + heads
        totalRecords = groups + heads
      } else if (syncType === "voucher") {
        // Export vouchers only
        xmlData = await generateVoucherDataXML(companyId, dateRange)
        const where: any = { companyId, status: "approved" }
        if (dateRange?.from || dateRange?.to) {
          where.date = {}
          if (dateRange.from) where.date.gte = new Date(dateRange.from)
          if (dateRange.to) where.date.lte = new Date(dateRange.to)
        }
        recordsSynced = await prisma.voucher.count({ where })
        totalRecords = recordsSynced
      } else if (syncType === "full") {
        // Export everything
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
        recordsSynced = groups + heads + vouchers
        totalRecords = recordsSynced
      }

      // Send XML to Tally if connection is provided
      if (connectionId) {
        const connection = await prisma.tallyConnection.findFirst({
          where: { id: connectionId, companyId },
        })

        if (connection) {
          if (connection.connectionType === "tally_gateway") {
            // Send to Tally Gateway
            const url = `http://${connection.host}:${connection.port}`
            const controller = new AbortController()
            const timeoutId = setTimeout(() => controller.abort(), 30000)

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

              if (!response.ok) {
                throw new Error(`Tally Gateway responded with status: ${response.status}`)
              }
            } catch (fetchError: any) {
              clearTimeout(timeoutId)
              throw new Error(
                fetchError.name === "AbortError"
                  ? "Connection timeout"
                  : `Failed to send to Tally Gateway: ${fetchError.message}`
              )
            }
          } else if (connection.connectionType === "local_file" && connection.filePath) {
            // Save to local file
            const fs = await import("fs/promises")
            const path = await import("path")

            const dir = path.dirname(connection.filePath)
            await fs.mkdir(dir, { recursive: true })
            await fs.writeFile(connection.filePath, xmlData, "utf-8")
          }
          // For xml_export type, XML is just generated (can be downloaded)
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
      errorMessage = error.message || "Export failed"
      await prisma.tallySync.update({
        where: { id: syncId },
        data: {
          status: "failed",
          errorMessage,
        },
      })
    }
  } catch (error) {
    console.error(`Error in export processor for ${syncId}:`, error)
    try {
      await prisma.tallySync.update({
        where: { id: syncId },
        data: {
          status: "failed",
          errorMessage: "Internal error processing export",
        },
      })
    } catch (updateError) {
      console.error(`Failed to update export status for ${syncId}:`, updateError)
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
    const { syncType, dateRange, connectionId } = body

    // Validate sync type
    const validSyncTypes = ["master", "voucher", "full"]
    if (!validSyncTypes.includes(syncType)) {
      return NextResponse.json(
        { success: false, error: "Invalid sync type. Use 'master', 'voucher', or 'full'" },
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

    // XML will be generated in background process

    // Create sync record
    const sync = await prisma.tallySync.create({
      data: {
        connectionId: connectionId || null,
        companyId: user.companyId,
        syncType,
        direction: "export",
        status: "in_progress",
        recordsSynced: 0,
        totalRecords: 0,
      },
    })

    // Process export asynchronously
    processExport(sync.id, user.companyId, syncType, dateRange, connectionId).catch((error) => {
      console.error(`Error processing export for sync ${sync.id}:`, error)
    })

    return NextResponse.json({
      success: true,
      data: {
        sync,
        xmlData: "", // Will be generated in background
      },
      message: "Export job started successfully",
    })
  } catch (error) {
    console.error("Error exporting to Tally:", error)
    return NextResponse.json(
      { success: false, error: "Failed to export to Tally" },
      { status: 500 }
    )
  }
}



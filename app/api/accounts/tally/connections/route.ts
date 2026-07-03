import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user || !user.companyId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const connections = await prisma.tallyConnection.findMany({
      where: {
        companyId: user.companyId,
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    // Remove password from response
    const safeConnections = connections.map((conn) => {
      const { password, ...safe } = conn
      return safe
    })

    return NextResponse.json({
      success: true,
      data: safeConnections,
    })
  } catch (error) {
    console.error("Error fetching Tally connections:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch Tally connections" },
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
    const {
      connectionType,
      connectionName,
      host,
      port,
      database,
      username,
      password,
      filePath,
      config,
    } = body

    // Validate required fields
    if (!connectionType || !connectionName) {
      return NextResponse.json(
        { success: false, error: "Connection type and name are required" },
        { status: 400 }
      )
    }

    // Validate connection type
    const validTypes = ["xml_export", "xml_import", "tally_gateway", "odbc", "local_file"]
    if (!validTypes.includes(connectionType)) {
      return NextResponse.json(
        { success: false, error: "Invalid connection type" },
        { status: 400 }
      )
    }

    // Validate based on connection type
    if (connectionType === "tally_gateway" || connectionType === "odbc") {
      if (!host || !port) {
        return NextResponse.json(
          { success: false, error: "Host and port are required for Gateway/ODBC connections" },
          { status: 400 }
        )
      }
    }

    if (connectionType === "odbc" && !database) {
      return NextResponse.json(
        { success: false, error: "Database is required for ODBC connections" },
        { status: 400 }
      )
    }

    if (connectionType === "local_file" && !filePath) {
      return NextResponse.json(
        { success: false, error: "File path is required for local file connections" },
        { status: 400 }
      )
    }

    // TODO: Encrypt password before storing
    const connection = await prisma.tallyConnection.create({
      data: {
        companyId: user.companyId,
        connectionType,
        connectionName,
        host: host || null,
        port: port || null,
        database: database || null,
        username: username || null,
        password: password || null, // Should be encrypted
        filePath: filePath || null,
        config: config || null,
        isActive: true,
      },
    })

    // Remove password from response
    const { password: _, ...safeConnection } = connection

    return NextResponse.json({
      success: true,
      data: safeConnection,
    })
  } catch (error) {
    console.error("Error creating Tally connection:", error)
    return NextResponse.json(
      { success: false, error: "Failed to create Tally connection" },
      { status: 500 }
    )
  }
}


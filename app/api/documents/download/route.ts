import { type NextRequest, NextResponse } from "next/server"
import { getAuthenticatedUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const documentName = searchParams.get("name")
    const projectId = searchParams.get("project")

    if (!documentName || !projectId) {
      return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 })
    }

    // For demo purposes, we'll create a simple PDF response
    // In a real implementation, you would fetch the actual document from storage
    const pdfContent = generateMockPDF(documentName) as any

    return new NextResponse(pdfContent, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${documentName}.pdf"`,
        "Content-Length": pdfContent.length.toString(),
      },
    })
  } catch (error) {
    console.error("Document download error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { documentName, stageId, projectId } = body

    if (!documentName || !projectId) {
      return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 })
    }

    // For demo purposes, we'll create a simple PDF response
    // In a real implementation, you would fetch the actual document from storage
    const pdfContent = generateMockPDF(documentName, stageId, projectId)as any

    return new NextResponse(pdfContent, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${documentName.replace(/\s+/g, "_")}.pdf"`,
        "Content-Length": pdfContent.length.toString(),
      },
    })
  } catch (error) {
    console.error("Document download error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

function generateMockPDF(documentName: string, stageId?: string, projectId?: string): Buffer {
  // This is a minimal PDF structure for demonstration
  // In a real implementation, you would use a PDF library or fetch from storage
  const pdfHeader = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
/Resources <<
/Font <<
/F1 5 0 R
>>
>>
>>
endobj

4 0 obj
<<
/Length 250
>>
stream
BT
/F1 16 Tf
100 700 Td
(${documentName}) Tj
0 -30 Td
/F1 12 Tf
(This is a demo document for the HVAC project.) Tj
0 -20 Td
(Generated on: ${new Date().toLocaleDateString()}) Tj
${
  stageId
    ? `0 -20 Td
(Stage ID: ${stageId}) Tj`
    : ""
}
${
  projectId
    ? `0 -20 Td
(Project ID: ${projectId}) Tj`
    : ""
}
0 -20 Td
(Document Type: Downloadable PDF) Tj
ET
endstream
endobj

5 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
endobj

xref
0 6
0000000000 65535 f 
0000000010 00000 n 
0000000053 00000 n 
0000000125 00000 n 
0000000348 00000 n 
0000000565 00000 n 
trailer
<<
/Size 6
/Root 1 0 R
>>
startxref
625
%%EOF`

  return Buffer.from(pdfHeader, "utf-8")
}

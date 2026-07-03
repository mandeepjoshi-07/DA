import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth'
import { prisma } from '@/lib/db'
import jsPDF from 'jspdf'
import 'jspdf-autotable'
import { getCompanyDateFormat, formatDateServer } from '@/lib/utils/server-date-format'

// Extend jsPDF type to include autoTable
declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string; stageId: string } }
) {
  try {
    // Authenticate user
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: projectId, stageId } = params
    
 
    // Get project details
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        company: true
      }
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // Get stage details - ensure it belongs to the project
    const stage = await prisma.workflowStage.findFirst({
      where: { 
        id: stageId,
        projectId: projectId 
      },
      include: {
        tasks: {
          orderBy: { order: 'asc' }
        }
      }
    })

    if (!stage) {
      console.error(`Stage ${stageId} not found for project ${projectId}`)
      return NextResponse.json({ error: 'Stage not found for this project' }, { status: 404 })
    }

    const companyDateFormat = await getCompanyDateFormat(user.companyId as string)

    // Get HVAC calculations if this is Heat Load stage
    let hvacData = null
    if (stage.name === 'Heat Load Calculation' || stage.title === 'Heat Load Calculation') {
      try {
        const hvacResponse = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/projects/${projectId}/hvac/export`, {
          headers: {
            'Authorization': request.headers.get('Authorization') || '',
            'Content-Type': 'application/json'
          }
        })
        
        if (hvacResponse.ok) {
          hvacData = await hvacResponse.json()
         } else {
          console.log('HVAC data not available or error fetching')
        }
      } catch (error) {
        console.error('Error fetching HVAC data:', error)
      }
    }

    // Generate PDF
    const pdf = new jsPDF()
    
    // Set up fonts and styling
    pdf.setFont('helvetica')
    
    // Header
    pdf.setFontSize(20)
    pdf.setTextColor(37, 99, 235) // Blue color
    pdf.text('Stage Report', 20, 30)
    
    pdf.setFontSize(12)
    pdf.setTextColor(0, 0, 0)
    pdf.text(`Project: ${project.name}`, 20, 45)
    pdf.text(`Stage: ${stage.name || stage.title}`, 20, 55)
    pdf.text(`Generated: ${formatDateServer(new Date().toISOString(), companyDateFormat)}`, 20, 65)
    
    // Draw line under header
    pdf.setDrawColor(37, 99, 235)
    pdf.setLineWidth(2)
    pdf.line(20, 70, 190, 70)
    
    let yPosition = 85

    // Project Information Section
    pdf.setFontSize(14)
    pdf.setTextColor(37, 99, 235)
    pdf.text('Project Information', 20, yPosition)
    yPosition += 10

    pdf.setFontSize(10)
    pdf.setTextColor(0, 0, 0)
    
    const projectInfo = [
      ['Project Name', project.name],
      ['Description', project.description || 'Not specified'],
      ['Status', project.status],
      ['Priority', project.priority],
      ['Client Name', project.clientName || 'Not specified'],
      ['Client Email', project.clientEmail || 'Not specified'],
      ['Client Phone', project.clientPhone || 'Not specified'],
      ['Location', project.locationAddress ? `${project.locationAddress}, ${project.locationCity}` : 'Not specified'],
      ['Budget', project.budget ? `$${project.budget.toLocaleString()}` : 'Not specified'],
      ['Start Date', project.startDate ? formatDateServer(project.startDate, companyDateFormat) : 'Not set'],
      ['End Date', project.endDate ? formatDateServer(project.endDate, companyDateFormat) : 'Not set'],
      ['Created By', 'Unknown'], // We'll get this from user lookup if needed
      ['Created Date', formatDateServer(project.createdAt, companyDateFormat)]
    ]

    pdf.autoTable({
      startY: yPosition,
      head: [['Field', 'Value']],
      body: projectInfo,
      theme: 'grid',
      headStyles: { fillColor: [249, 250, 251], textColor: [55, 65, 81] },
      bodyStyles: { textColor: [107, 114, 128] },
      columnStyles: {
        0: { cellWidth: 50, fontStyle: 'bold' },
        1: { cellWidth: 120 }
      },
      margin: { left: 20, right: 20 }
    })

    yPosition = (pdf as any).lastAutoTable.finalY + 15

    // Stage Information Section
    pdf.setFontSize(14)
    pdf.setTextColor(37, 99, 235)
    pdf.text('Stage Information', 20, yPosition)
    yPosition += 10

    pdf.setFontSize(10)
    pdf.setTextColor(0, 0, 0)

    const stageInfo = [
      ['Stage Name', stage.name || stage.title],
      ['Description', stage.description || 'Not specified'],
      ['Order', stage.order?.toString() || 'Not specified'],
      ['Status', stage.status || 'Not specified'],
      ['Total Tasks', stage.tasks?.length?.toString() || '0']
    ]

    pdf.autoTable({
      startY: yPosition,
      head: [['Field', 'Value']],
      body: stageInfo,
      theme: 'grid',
      headStyles: { fillColor: [249, 250, 251], textColor: [55, 65, 81] },
      bodyStyles: { textColor: [107, 114, 128] },
      columnStyles: {
        0: { cellWidth: 50, fontStyle: 'bold' },
        1: { cellWidth: 120 }
      },
      margin: { left: 20, right: 20 }
    })

    yPosition = (pdf as any).lastAutoTable.finalY + 15

    // Tasks Section
    if (stage.tasks && stage.tasks.length > 0) {
      pdf.setFontSize(14)
      pdf.setTextColor(37, 99, 235)
      pdf.text('Tasks', 20, yPosition)
      yPosition += 10

      const taskData = stage.tasks.map((task: any) => [
        task.title || task.name || 'Untitled',
        task.description || 'No description',
        task.status || 'Not specified',
        task.priority || 'Not specified',
        'Unassigned', // TODO: Get assigned user name from assigneeId
        task.dueDate ? formatDateServer(task.dueDate, companyDateFormat) : 'Not set'
      ])

      pdf.autoTable({
        startY: yPosition,
        head: [['Task', 'Description', 'Status', 'Priority', 'Assigned To', 'Due Date']],
        body: taskData,
        theme: 'grid',
        headStyles: { fillColor: [249, 250, 251], textColor: [55, 65, 81] },
        bodyStyles: { textColor: [107, 114, 128] },
        columnStyles: {
          0: { cellWidth: 30, fontStyle: 'bold' },
          1: { cellWidth: 40 },
          2: { cellWidth: 20 },
          3: { cellWidth: 20 },
          4: { cellWidth: 25 },
          5: { cellWidth: 25 }
        },
        margin: { left: 20, right: 20 }
      })

      yPosition = (pdf as any).lastAutoTable.finalY + 15
    }

    // HVAC Calculations Section (if available)
    if (hvacData && hvacData.spacesCount > 0) {
      pdf.setFontSize(14)
      pdf.setTextColor(37, 99, 235)
      pdf.text('HVAC Calculations Summary', 20, yPosition)
      yPosition += 10

      const hvacSummary = [
        ['Total Spaces', hvacData.spacesCount.toString()],
        ['Total Area', hvacData.overallResults?.totalArea ? `${hvacData.overallResults.totalArea} sq ft` : 'Not calculated'],
        ['Summer Cooling Load', hvacData.overallResults?.summer?.totalCoolingLoad ? `${hvacData.overallResults.summer.totalCoolingLoad} TR` : 'Not calculated'],
        ['Monsoon Cooling Load', hvacData.overallResults?.monsoon?.totalCoolingLoad ? `${hvacData.overallResults.monsoon.totalCoolingLoad} TR` : 'Not calculated'],
        ['Winter Cooling Load', hvacData.overallResults?.winter?.totalCoolingLoad ? `${hvacData.overallResults.winter.totalCoolingLoad} TR` : 'Not calculated']
      ]

      pdf.autoTable({
        startY: yPosition,
        head: [['Field', 'Value']],
        body: hvacSummary,
        theme: 'grid',
        headStyles: { fillColor: [249, 250, 251], textColor: [55, 65, 81] },
        bodyStyles: { textColor: [107, 114, 128] },
        columnStyles: {
          0: { cellWidth: 50, fontStyle: 'bold' },
          1: { cellWidth: 120 }
        },
        margin: { left: 20, right: 20 }
      })

      yPosition = (pdf as any).lastAutoTable.finalY + 15
    }

    // Footer
    const pageCount = pdf.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
      pdf.setPage(i)
      pdf.setFontSize(8)
      pdf.setTextColor(107, 114, 128)
      pdf.text(`Page ${i} of ${pageCount}`, 20, 290)
      pdf.text(`Generated on ${formatDateServer(new Date().toISOString(), companyDateFormat)}`, 120, 290)
    }

    // Generate PDF buffer
    const pdfBuffer = Buffer.from(pdf.output('arraybuffer'))

    // Return PDF as response
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${project.name}_${stage.name || stage.title}_Report_${new Date().toISOString().split('T')[0]}.pdf"`,
        'Content-Length': pdfBuffer.length.toString()
      }
    })

  } catch (error) {
    console.error('Error generating PDF report:', error)
    return NextResponse.json(
      { error: 'Failed to generate PDF report' },
      { status: 500 }
    )
  }
}

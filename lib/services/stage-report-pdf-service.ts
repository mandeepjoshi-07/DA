import { HvacSpaceOutput } from '@/types/hvac-calculator'

interface StageReportData {
  stageName: string
  progress: number
  status: string
  tasks: number
  completedTasks: number
  deliverables: any
  generatedAt: string
  projectName?: string
  projectId?: string
  hvacCalculations?: any[]
  stageDescription?: string
  startDate?: string
  endDate?: string
}

export class StageReportPdfService {
  public static async generateStageReportPdf(reportData: StageReportData): Promise<Blob> {
    const htmlContent = this.generateHtmlContent(reportData)

    // Create a new window to generate PDF
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      throw new Error('Unable to open print window')
    }

    printWindow.document.write(htmlContent)
    printWindow.document.close()

    // Wait for content to load
    await new Promise(resolve => {
      printWindow.onload = resolve
    })

    // Trigger print dialog
    printWindow.print()

    // Ensure focus returns to main window after print dialog
    setTimeout(() => {
      if (window.focus) {
        window.focus()
      }
      // Dispatch custom event to notify that PDF export is complete
      window.dispatchEvent(new CustomEvent('pdfExportComplete'))
    }, 1000)

    // Return a mock blob for now (in a real implementation, you'd use a PDF library)
    return new Blob(['PDF content would be generated here'], { type: 'application/pdf' })
  }

  private static generateHtmlContent(data: StageReportData): string {
    const currentDate = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })

    const currentTime = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    })

    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Stage Report - ${data.stageName}</title>
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #333;
            background: white;
          }
          
          .container {
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
          }
          
          .header {
            border-bottom: 3px solid #2563eb;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          
          .logo-section {
            display: flex;
            align-items: center;
            margin-bottom: 15px;
          }
          
          .logo {
            width: 50px;
            height: 50px;
            background: #2563eb;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-weight: bold;
            font-size: 20px;
            margin-right: 15px;
          }
          
          .company-info h1 {
            color: #2563eb;
            font-size: 28px;
            font-weight: 700;
            margin-bottom: 5px;
          }
          
          .company-info p {
            color: #6b7280;
            font-size: 14px;
          }
          
          .report-title {
            text-align: center;
            margin: 30px 0;
          }
          
          .report-title h2 {
            color: #1f2937;
            font-size: 24px;
            font-weight: 600;
            margin-bottom: 10px;
          }
          
          .report-title p {
            color: #6b7280;
            font-size: 16px;
          }
          
          .section {
            margin-bottom: 30px;
            background: #f9fafb;
            padding: 20px;
            border-radius: 8px;
            border-left: 4px solid #2563eb;
          }
          
          .section h3 {
            color: #1f2937;
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 15px;
            display: flex;
            align-items: center;
          }
          
          .section-icon {
            width: 20px;
            height: 20px;
            margin-right: 8px;
            color: #2563eb;
          }
          
          .info-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin-bottom: 20px;
          }
          
          .info-item {
            display: flex;
            justify-content: space-between;
            padding: 10px 0;
            border-bottom: 1px solid #e5e7eb;
          }
          
          .info-item:last-child {
            border-bottom: none;
          }
          
          .info-label {
            font-weight: 600;
            color: #374151;
          }
          
          .info-value {
            color: #6b7280;
          }
          
          .status-badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
          }
          
          .status-pending {
            background: #fef3c7;
            color: #92400e;
          }
          
          .status-in-progress {
            background: #dbeafe;
            color: #1e40af;
          }
          
          .status-completed {
            background: #d1fae5;
            color: #065f46;
          }
          
          .progress-bar {
            width: 100%;
            height: 8px;
            background: #e5e7eb;
            border-radius: 4px;
            overflow: hidden;
            margin: 10px 0;
          }
          
          .progress-fill {
            height: 100%;
            background: linear-gradient(90deg, #2563eb, #3b82f6);
            transition: width 0.3s ease;
          }
          
          .tasks-section {
            margin-top: 20px;
          }
          
          .task-item {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 12px 0;
            border-bottom: 1px solid #e5e7eb;
          }
          
          .task-item:last-child {
            border-bottom: none;
          }
          
          .task-name {
            font-weight: 500;
            color: #374151;
          }
          
          .task-status {
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
          }
          
          .hvac-results {
            margin-top: 20px;
          }
          
          .hvac-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 15px;
            margin-top: 15px;
          }
          
          .hvac-item {
            text-align: center;
            padding: 15px;
            background: white;
            border-radius: 6px;
            border: 1px solid #e5e7eb;
          }
          
          .hvac-value {
            font-size: 20px;
            font-weight: 700;
            color: #2563eb;
            margin-bottom: 5px;
          }
          
          .hvac-label {
            font-size: 12px;
            color: #6b7280;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          
          .footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #e5e7eb;
            text-align: center;
            color: #6b7280;
            font-size: 12px;
          }
          
          .deliverables-list {
            list-style: none;
            padding: 0;
          }
          
          .deliverables-list li {
            padding: 8px 0;
            border-bottom: 1px solid #e5e7eb;
            display: flex;
            align-items: center;
          }
          
          .deliverables-list li:last-child {
            border-bottom: none;
          }
          
          .deliverable-check {
            color: #10b981;
            margin-right: 10px;
            font-weight: bold;
          }
          
          @media print {
            body {
              -webkit-print-color-adjust: exact;
              color-adjust: exact;
            }
            
            .container {
              max-width: none;
              margin: 0;
              padding: 0;
            }
            
            .section {
              break-inside: avoid;
            }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <!-- Header -->
          <div class="header">
            <div class="logo-section">
              <div class="logo">DA</div>
              <div class="company-info">
                <h1>Duct Architect</h1>
                <p>HVAC Design & Calculation System</p>
              </div>
            </div>
          </div>
          
          <!-- Report Title -->
          <div class="report-title">
            <h2>Stage Progress Report</h2>
            <p>${data.stageName} - Generated on ${currentDate} at ${currentTime}</p>
          </div>
          
          <!-- Stage Information -->
          <div class="section">
            <h3>
              <span class="section-icon">📋</span>
              Stage Information
            </h3>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">Stage Name:</span>
                <span class="info-value">${data.stageName}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Status:</span>
                <span class="info-value">
                  <span class="status-badge status-${data.status}">${data.status}</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">Progress:</span>
                <span class="info-value">${data.progress}%</span>
              </div>
              <div class="info-item">
                <span class="info-label">Project:</span>
                <span class="info-value">${data.projectName || 'N/A'}</span>
              </div>
              ${data.startDate ? `
                <div class="info-item">
                  <span class="info-label">Start Date:</span>
                  <span class="info-value">${new Date(data.startDate).toLocaleDateString()}</span>
                </div>
              ` : ''}
              ${data.endDate ? `
                <div class="info-item">
                  <span class="info-label">End Date:</span>
                  <span class="info-value">${new Date(data.endDate).toLocaleDateString()}</span>
                </div>
              ` : ''}
            </div>
            
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${data.progress}%"></div>
            </div>
          </div>
          
          <!-- Tasks Section -->
          <div class="section">
            <h3>
              <span class="section-icon">✅</span>
              Tasks Overview
            </h3>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">Total Tasks:</span>
                <span class="info-value">${data.tasks}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Completed Tasks:</span>
                <span class="info-value">${data.completedTasks}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Completion Rate:</span>
                <span class="info-value">${data.tasks > 0 ? Math.round((data.completedTasks / data.tasks) * 100) : 0}%</span>
              </div>
            </div>
          </div>
          
          <!-- HVAC Results (if available) -->
          ${data.hvacCalculations && data.hvacCalculations.length > 0 ? `
            <div class="section">
              <h3>
                <span class="section-icon">🌡️</span>
                HVAC Calculation Results
              </h3>
              <div class="hvac-results">
                <div class="hvac-grid">
                  <div class="hvac-item">
                    <div class="hvac-value">${data.hvacCalculations.length}</div>
                    <div class="hvac-label">Total Spaces</div>
                  </div>
                  ${data.hvacCalculations.reduce((acc, calc) => {
      const output = calc.spaceOutput || {}
      const summerTR = output.TR || 0
      const monsoonTR = output.monsoonCal?.TRmonsoon || 0
      const winterTR = output.winterCal?.TR || 0
      return {
        totalSummer: (acc.totalSummer || 0) + summerTR,
        totalMonsoon: (acc.totalMonsoon || 0) + monsoonTR,
        totalWinter: (acc.totalWinter || 0) + winterTR,
        totalArea: (acc.totalArea || 0) + (calc.sizeSqrft || 0)
      }
    }, {}).totalSummer ? `
                    <div class="hvac-item">
                      <div class="hvac-value">${data.hvacCalculations.reduce((sum, calc) => sum + (calc.spaceOutput?.TR || 0), 0).toFixed(2)}</div>
                      <div class="hvac-label">Summer TR</div>
                    </div>
                  ` : ''}
                  ${data.hvacCalculations.reduce((acc, calc) => {
      const output = calc.spaceOutput || {}
      const monsoonTR = output.monsoonCal?.TRmonsoon || 0
      return (acc || 0) + monsoonTR
    }, 0) > 0 ? `
                    <div class="hvac-item">
                      <div class="hvac-value">${data.hvacCalculations.reduce((sum, calc) => sum + (calc.spaceOutput?.monsoonCal?.TRmonsoon || 0), 0).toFixed(2)}</div>
                      <div class="hvac-label">Monsoon TR</div>
                    </div>
                  ` : ''}
                  ${data.hvacCalculations.reduce((acc, calc) => {
      const output = calc.spaceOutput || {}
      const winterTR = output.winterCal?.TR || 0
      return (acc || 0) + winterTR
    }, 0) > 0 ? `
                    <div class="hvac-item">
                      <div class="hvac-value">${data.hvacCalculations.reduce((sum, calc) => sum + (calc.spaceOutput?.winterCal?.TR || 0), 0).toFixed(2)}</div>
                      <div class="hvac-label">Winter TR</div>
                    </div>
                  ` : ''}
                  <div class="hvac-item">
                    <div class="hvac-value">${data.hvacCalculations.reduce((sum, calc) => sum + (calc.sizeSqrft || 0), 0).toFixed(0)}</div>
                    <div class="hvac-label">Total Area (sq ft)</div>
                  </div>
                </div>
              </div>
            </div>
          ` : ''}
          
          <!-- Deliverables Section -->
          ${data.deliverables ? `
            <div class="section">
              <h3>
                <span class="section-icon">📦</span>
                Stage Deliverables
              </h3>
              <ul class="deliverables-list">
                ${Array.isArray(data.deliverables) ? data.deliverables.map((deliverable: any) => `
                  <li>
                    <span class="deliverable-check">✓</span>
                    ${deliverable.title || deliverable.name || deliverable}
                  </li>
                `).join('') : `
                  <li>
                    <span class="deliverable-check">✓</span>
                    ${data.deliverables}
                  </li>
                `}
              </ul>
            </div>
          ` : ''}
          
          <!-- Footer -->
          <div class="footer">
            <p>Generated by Duct Architect System on ${currentDate} at ${currentTime}</p>
            <p>This report contains confidential information and is intended for authorized personnel only.</p>
          </div>
        </div>
      </body>
      </html>
    `
  }
}

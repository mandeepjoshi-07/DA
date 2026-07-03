// PDF Export Service for HVAC Calculator Results
// Based on the PDF generation patterns from Hvaccalculator.md

import { HvacSpaceOutput, HvacFormData } from '@/types/hvac-calculator';
import { UNITS, HVAC_DECIMAL_PRECISION } from '@/lib/constants/hvac-constants';
import { UnitSystem } from '@/lib/constants/preferences';
import { getAreaUnitLabel, getVolumeUnitLabel, getLengthUnitLabel } from '@/lib/utils/unit-utils';

export class PdfExportService {
  /**
   * Generate PDF content for HVAC calculation results
   */
  public static generatePdfContent(
    inputData: HvacFormData,
    results: HvacSpaceOutput,
    season: 'summer' | 'winter' | 'monsoon' = 'summer',
    unitSystem: UnitSystem = UnitSystem.IMPERIAL,
    dateFormat: string = 'DD/MM/YYYY'
  ): string {
    function fmtDate(d: Date): string {
      try {
        switch (dateFormat) {
          case 'MM/DD/YYYY': return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })
          case 'DD/MM/YYYY': return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
          case 'YYYY-MM-DD': return d.toLocaleDateString('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' })
          case 'DD.MM.YYYY': return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '.')
          case 'YYYY/MM/DD': return d.toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/-/g, '/')
          case 'DD-MM-YYYY': return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')
          case 'MM-DD-YYYY': return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }).replace(/\//g, '-')
          case 'DD MMM YYYY': return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
          case 'MMMM DD, YYYY': return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
          default: return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
        }
      } catch { return d.toLocaleDateString() }
    }
    const { space_output } = results;
    const calculationResult = season === 'summer' 
      ? space_output.mainCalculationResult 
      : season === 'winter' 
        ? space_output.winterCal 
        : space_output.monsoonCal;

    const formatNumber = (value: number, decimals: number = HVAC_DECIMAL_PRECISION): string => {
      return Number(value || 0).toFixed(decimals);
    };

    // Get dynamic unit labels based on unit system
    const areaUnit = getAreaUnitLabel(unitSystem);
    const volumeUnit = getVolumeUnitLabel(unitSystem);
    const lengthUnit = getLengthUnitLabel(unitSystem);

    // Calculate section totals
    const solarGainTotal = Number(calculationResult.sumOfSolarGainResults || 0);
    const wallRoofHeatTotal = Number(calculationResult.sumOfSolarTransGainWallResults || 0);
    const internalHeatTotal = 
      (Number(calculationResult.internalHeatGainResult?.internalHeatGainPeopleBtuResult || 0)) +
      (Number(calculationResult.internalHeatGainResult?.internalHeatGainLightBtuResult || 0)) +
      (Number(calculationResult.internalHeatGainResult?.internalHeatGainEqLoadBtuResult || 0));
    const transGainTotal = 
      (Number(calculationResult.transGainExceptWallResult?.transGainExceptWallGlassHeatGainResult || 0)) +
      (Number(calculationResult.transGainExceptWallResult?.transGainExceptPartitonHeatGainResult || 0)) +
      (Number(calculationResult.transGainExceptWallResult?.transGainExceptCeilingHeatGainResult || 0)) +
      (Number(calculationResult.transGainExceptWallResult?.transGainExceptFloorHeatGainResult || 0));
    const outsideAirHeatTotal = 
      (Number(calculationResult.outsideAirResult?.outsideAirHeatGainResult || 0)) +
      (Number(calculationResult.outsideAirResult?.outSideAirHeatSensibleResult || 0)) +
      (Number(calculationResult.outsideAirResult?.outSideAirHeatLatentResult || 0));
    const roomSensibleHeat = Number(calculationResult.roomSensibleHeatRSH || 0);

    // Get seasonal styling
    const getSeasonalStyles = (season: string) => {
      switch (season.toLowerCase()) {
        case 'summer':
          return {
            gradient: 'linear-gradient(to right, #fff7ed, #fef3c7)',
            borderColor: '#fb923c',
            titleColor: '#9a3412',
            backgroundColor: '#fff7ed'
          };
        case 'winter':
          return {
            gradient: 'linear-gradient(to right, #eff6ff, #cffafe)',
            borderColor: '#60a5fa',
            titleColor: '#1e3a8a',
            backgroundColor: '#eff6ff'
          };
        case 'monsoon':
          return {
            gradient: 'linear-gradient(to right, #f0fdf4, #d1fae5)',
            borderColor: '#4ade80',
            titleColor: '#166534',
            backgroundColor: '#f0fdf4'
          };
        default:
          return {
            gradient: 'linear-gradient(to right, #f9fafb, #f1f5f9)',
            borderColor: '#9ca3af',
            titleColor: '#111827',
            backgroundColor: '#f9fafb'
          };
      }
    };

    const seasonalStyles = getSeasonalStyles(season);

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>HVAC Calculator Report - ${season.toUpperCase()}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 20px;
            color: #333;
            line-height: 1.4;
          }
          .header {
            text-align: center;
            border-bottom: 2px solid #333;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          .header h1 {
            margin: 0;
            font-size: 24px;
            color: #2c3e50;
          }
          .header h2 {
            margin: 5px 0 0 0;
            font-size: 18px;
            color: #7f8c8d;
          }
          .section {
            margin-bottom: 30px;
            page-break-inside: avoid;
          }
          .section h3 {
            background-color: #3498db;
            color: white;
            padding: 10px;
            margin: 0 0 15px 0;
            font-size: 16px;
            border-radius: 4px;
          }
          .input-data {
            background-color: #f8f9fa;
            padding: 15px;
            border-radius: 4px;
            margin-bottom: 20px;
          }
          .input-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 10px;
          }
          .input-item {
            display: flex;
            justify-content: space-between;
            padding: 5px 0;
            border-bottom: 1px solid #e9ecef;
          }
          .input-label {
            font-weight: bold;
            color: #495057;
          }
          .input-value {
            color: #6c757d;
          }
          .results-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
          }
          .result-card {
            border: 1px solid #dee2e6;
            border-radius: 4px;
            overflow: hidden;
          }
          .result-card h4 {
            background-color: #6c757d;
            color: white;
            margin: 0;
            padding: 10px;
            font-size: 14px;
          }
          .result-item {
            display: flex;
            justify-content: space-between;
            padding: 8px 15px;
            border-bottom: 1px solid #e9ecef;
          }
          .result-item:last-child {
            border-bottom: none;
          }
          .result-label {
            font-weight: 500;
            color: #495057;
          }
          .result-value {
            font-family: monospace;
            color: #212529;
            font-weight: bold;
          }
          .summary {
            background-color: #e8f5e8;
            border: 2px solid #28a745;
            border-radius: 4px;
            padding: 20px;
            margin-top: 30px;
          }
          .summary h3 {
            background-color: #28a745;
            margin: -20px -20px 15px -20px;
            padding: 15px 20px;
            border-radius: 2px 2px 0 0;
          }
          .summary-item {
            display: flex;
            justify-content: space-between;
            padding: 10px 0;
            font-size: 16px;
            border-bottom: 1px solid #c3e6c3;
          }
          .summary-item:last-child {
            border-bottom: none;
            font-weight: bold;
            font-size: 18px;
            color: #155724;
          }
          .unit {
            color: #6c757d;
            font-size: 12px;
            margin-left: 5px;
          }
          .summary-card {
            border: 2px solid ${seasonalStyles.borderColor};
            border-radius: 8px;
            background: ${seasonalStyles.gradient};
            padding: 20px;
            margin-bottom: 30px;
            page-break-inside: avoid;
          }
          .summary-card h2 {
            color: ${seasonalStyles.titleColor};
            margin: 0 0 20px 0;
            font-size: 20px;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          .metric-cards {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 15px;
            margin-bottom: 25px;
          }
          .metric-card {
            background: white;
            border-radius: 8px;
            padding: 20px;
            text-align: center;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          }
          .metric-value {
            font-size: 28px;
            font-weight: bold;
            margin-bottom: 8px;
          }
          .metric-value.blue { color: #2563eb; }
          .metric-value.green { color: #16a34a; }
          .metric-value.purple { color: #9333ea; }
          .metric-label {
            font-size: 13px;
            color: #6b7280;
          }
          .section-totals {
            background: white;
            border-radius: 8px;
            padding: 20px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          }
          .section-totals h3 {
            font-size: 18px;
            font-weight: 600;
            margin: 0 0 15px 0;
            color: #1f2937;
          }
          .totals-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 12px;
            font-size: 14px;
          }
          .total-item {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
          }
          .total-label {
            font-weight: 500;
          }
          .total-label.blue { color: #1d4ed8; }
          .total-label.green { color: #15803d; }
          .total-label.orange { color: #c2410c; }
          .total-label.purple { color: #7c3aed; }
          .total-label.red { color: #dc2626; }
          .total-label.indigo { color: #4338ca; }
          .total-value {
            font-family: monospace;
            font-weight: bold;
          }
          .total-value.blue { color: #1d4ed8; }
          .total-value.green { color: #15803d; }
          .total-value.orange { color: #c2410c; }
          .total-value.purple { color: #7c3aed; }
          .total-value.red { color: #dc2626; }
          .total-value.indigo { color: #4338ca; }
          @media print {
            body { margin: 0; }
            .section { page-break-inside: avoid; }
            .summary-card { page-break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>HVAC Load Calculation Report</h1>
          <h2>${season.toUpperCase()} Conditions</h2>
          <p>Project: ${inputData.projectName} | Space: ${inputData.space_name}</p>
          <p>Generated on: ${fmtDate(new Date())}</p>
        </div>

        <div class="section">
          <h3>Input Data</h3>
          <div class="input-data">
            <div class="input-grid">
              <div class="input-item">
                <span class="input-label">Project Name:</span>
                <span class="input-value">${inputData.projectName}</span>
              </div>
              <div class="input-item">
                <span class="input-label">Space Name:</span>
                <span class="input-value">${inputData.space_name}</span>
              </div>
              <div class="input-item">
                <span class="input-label">Size:</span>
                <span class="input-value">${formatNumber(inputData.size_sqrft, 2)} ${areaUnit}</span>
              </div>
              <div class="input-item">
                <span class="input-label">Height:</span>
                <span class="input-value">${formatNumber(inputData.height, 2)} ${lengthUnit}</span>
              </div>
              <div class="input-item">
                <span class="input-label">Volume:</span>
                <span class="input-value">${formatNumber(inputData.size_cuft, 0)} ${volumeUnit}</span>
              </div>
              <div class="input-item">
                <span class="input-label">Outside Temperature:</span>
                <span class="input-value">${formatNumber(inputData.outside, 2)} °F</span>
              </div>
              <div class="input-item">
                <span class="input-label">Room Temperature:</span>
                <span class="input-value">${formatNumber(inputData.room, 2)} °F</span>
              </div>
              <div class="input-item">
                <span class="input-label">Occupancy:</span>
                <span class="input-value">${inputData.occupancy} people</span>
              </div>
              <div class="input-item">
                <span class="input-label">Lighting Load:</span>
                <span class="input-value">${formatNumber(inputData.lighting, 2)} W/sq.ft</span>
              </div>
              <div class="input-item">
                <span class="input-label">Equipment Load:</span>
                <span class="input-value">${formatNumber(inputData.eqLoad, 2)} W/sq.ft</span>
              </div>
              <div class="input-item">
                <span class="input-label">Fresh Air:</span>
                <span class="input-value">${formatNumber(inputData.freshAir, 2)} CFM/person</span>
              </div>
              <div class="input-item">
                <span class="input-label">Air Change:</span>
                <span class="input-value">${formatNumber(inputData.AirChange, 2)} ACH</span>
              </div>
            </div>
          </div>
        </div>

        <div class="summary-card">
          <h2>${season.charAt(0).toUpperCase() + season.slice(1)} Season Summary</h2>
          <div class="metric-cards">
            <div class="metric-card">
              <div class="metric-value blue">${formatNumber(Number(calculationResult.TR || 0), 4)}</div>
              <div class="metric-label">Tons of Refrigeration</div>
            </div>
            <div class="metric-card">
              <div class="metric-value green">${formatNumber(Number(calculationResult.grandTotalHeat || 0), 4)}</div>
              <div class="metric-label">Total Heat Load (BTU)</div>
            </div>
            <div class="metric-card">
              <div class="metric-value purple">${formatNumber(Number(calculationResult.dehumiDifieldCfm || 0), 4)}</div>
              <div class="metric-label">CFM Required</div>
            </div>
          </div>
          
          <div class="section-totals">
            <h3>Section Totals Summary</h3>
            <div class="totals-grid">
              <div class="total-item">
                <span class="total-label blue">Solar Gain:</span>
                <span class="total-value blue">${formatNumber(solarGainTotal, 4)} BTU</span>
              </div>
              <div class="total-item">
                <span class="total-label green">Wall & Roof Heat:</span>
                <span class="total-value green">${formatNumber(wallRoofHeatTotal, 4)} BTU</span>
              </div>
              <div class="total-item">
                <span class="total-label orange">Internal Heat:</span>
                <span class="total-value orange">${formatNumber(internalHeatTotal, 4)} BTU</span>
              </div>
              <div class="total-item">
                <span class="total-label purple">Trans Gain:</span>
                <span class="total-value purple">${formatNumber(transGainTotal, 4)} BTU</span>
              </div>
              <div class="total-item">
                <span class="total-label red">Outside Air Heat:</span>
                <span class="total-value red">${formatNumber(outsideAirHeatTotal, 4)} BTU</span>
              </div>
              <div class="total-item">
                <span class="total-label indigo">Room Sensible Heat (RSH):</span>
                <span class="total-value indigo">${formatNumber(roomSensibleHeat, 4)} BTU</span>
              </div>
            </div>
          </div>
        </div>

        <div style="margin-top: 40px; text-align: center; color: #6c757d; font-size: 12px;">
          <p>This report was generated by the HVAC Calculator system</p>
          <p>For technical support, please contact your system administrator</p>
        </div>
      </body>
      </html>
    `;

    return html;
  }

  /**
   * Download PDF using browser's print functionality
   */
  public static downloadPdf(
    inputData: HvacFormData,
    results: HvacSpaceOutput,
    season: 'summer' | 'winter' | 'monsoon' = 'summer',
    unitSystem: UnitSystem = UnitSystem.IMPERIAL,
    dateFormat: string = 'DD/MM/YYYY'
  ): void {
    const htmlContent = this.generatePdfContent(inputData, results, season, unitSystem, dateFormat);
    
    // Create a new window with the HTML content
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      
      // Wait for content to load, then trigger print
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
        }, 500);
      };
    }
  }

  /**
   * Download PDF from DOM element using print functionality
   */
  public static async downloadPdfFromElement(
    element: HTMLElement,
    inputData: HvacFormData,
    season: 'summer' | 'winter' | 'monsoon' = 'summer',
    dateFormat: string = 'DD/MM/YYYY'
  ): Promise<void> {
    function fmtDate(d: Date): string {
      try {
        switch (dateFormat) {
          case 'MM/DD/YYYY': return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })
          case 'DD/MM/YYYY': return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
          case 'YYYY-MM-DD': return d.toLocaleDateString('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' })
          case 'DD.MM.YYYY': return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '.')
          case 'YYYY/MM/DD': return d.toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/-/g, '/')
          case 'DD-MM-YYYY': return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')
          case 'MM-DD-YYYY': return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }).replace(/\//g, '-')
          case 'DD MMM YYYY': return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
          case 'MMMM DD, YYYY': return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
          default: return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
        }
      } catch { return d.toLocaleDateString() }
    }
    // Clone the element to avoid modifying the original
    const clonedElement = element.cloneNode(true) as HTMLElement;
    
    // Remove tabs UI elements (TabsList and TabsTrigger)
    const tabsList = clonedElement.querySelector('[role="tablist"]');
    if (tabsList) {
      tabsList.remove();
    }
    
    // Remove all tab triggers/buttons
    const tabTriggers = clonedElement.querySelectorAll('[role="tab"]');
    tabTriggers.forEach((tab) => tab.remove());
    
    // Find and show only the active tab content based on season
    // Radix UI tabs use data-state="active" for active tabs and value attribute for TabsContent
    const tabContents = clonedElement.querySelectorAll('[role="tabpanel"]');
    tabContents.forEach((tabPanel) => {
      const tabPanelElement = tabPanel as HTMLElement;
      
      // Check if this tab panel matches the active season
      // TabsContent has a value attribute that matches the season
      const tabValue = tabPanelElement.getAttribute('data-value') || 
                      tabPanelElement.getAttribute('value');
      
      // Check if it's the active tab (data-state="active" or matches season value)
      const isActiveState = tabPanelElement.getAttribute('data-state') === 'active';
      const matchesSeason = tabValue === season;
      
      // Only keep the active season tab content, remove others
      if (matchesSeason || (isActiveState && !tabValue)) {
        // This is the active tab - make sure it's visible
        tabPanelElement.style.display = 'block';
        tabPanelElement.removeAttribute('hidden');
        tabPanelElement.setAttribute('data-state', 'active');
      } else {
        // Remove inactive tabs
        tabPanelElement.remove();
      }
    });
    
    // Also check for any elements with data-radix-tabs-content that might have value attribute
    const radixTabContents = clonedElement.querySelectorAll('[data-radix-tabs-content]');
    radixTabContents.forEach((tabPanel) => {
      const tabPanelElement = tabPanel as HTMLElement;
      const tabValue = tabPanelElement.getAttribute('data-value') || 
                      tabPanelElement.getAttribute('value');
      
      if (tabValue !== season) {
        tabPanelElement.remove();
      }
    });
    
    // Get all stylesheet links from the current document
    const styleLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map((link) => (link as HTMLLinkElement).href)
      .map((href) => `<link rel="stylesheet" href="${href}">`)
      .join('\n');
    
    // Get all style tags from the document
    const styleTags = Array.from(document.querySelectorAll('style'))
      .map((style) => style.outerHTML)
      .join('\n');
    
    // Create HTML content with header and cloned element
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>HVAC Calculator Report - ${season.toUpperCase()}</title>
        ${styleLinks}
        ${styleTags}
        <style>
          * {
            box-sizing: border-box;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
            margin: 0;
            padding: 20px;
            background: white;
            color: #333;
          }
          .header {
            text-align: center;
            border-bottom: 2px solid #333;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          .header h1 {
            margin: 0;
            font-size: 24px;
            color: #2c3e50;
          }
          .header h2 {
            margin: 5px 0 0 0;
            font-size: 18px;
            color: #7f8c8d;
          }
          .header-info {
            margin-top: 10px;
            font-size: 14px;
            color: #555;
          }
          /* Page break utilities */
          .page-break-before {
            page-break-before: always;
            break-before: page;
          }
          .page-break-after {
            page-break-after: always;
            break-after: page;
          }
          .page-break-inside-avoid {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .page-break-after-avoid {
            page-break-after: avoid;
            break-after: avoid;
          }
          .page-break-before-avoid {
            page-break-before: avoid;
            break-before: avoid;
          }
          /* Hide tabs in PDF */
          [role="tablist"],
          [role="tab"],
          button[role="tab"],
          [data-radix-tabs-list] {
            display: none !important;
          }
          @media print {
            body { margin: 0; padding: 0; }
            .header { page-break-after: avoid; break-after: avoid; }
            * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
            /* Hide tabs */
            [role="tablist"],
            [role="tab"],
            button[role="tab"],
            [data-radix-tabs-list] {
              display: none !important;
            }
            /* Ensure cards don't break across pages */
            [class*="card"], [class*="Card"] {
              page-break-inside: avoid;
              break-inside: avoid;
            }
            /* Summary cards should stay together */
            .summary-card, .metric-cards {
              page-break-inside: avoid;
              break-inside: avoid;
            }
            /* Section totals should stay together */
            .section-totals {
              page-break-inside: avoid;
              break-inside: avoid;
            }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>HVAC Load Calculation Report</h1>
          <h2>${season.charAt(0).toUpperCase() + season.slice(1)} Conditions</h2>
          <div class="header-info">
            <p>Project: ${inputData.projectName || 'N/A'} | Space: ${inputData.space_name || 'N/A'}</p>
            <p>Generated on: ${fmtDate(new Date())}</p>
          </div>
        </div>
        ${clonedElement.outerHTML}
        <div style="margin-top: 40px; text-align: center; color: #6c757d; font-size: 12px;">
          <p>This report was generated by the HVAC Calculator system</p>
        </div>
      </body>
      </html>
    `;
    
    // Create a new window with the HTML content
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      
      // Wait for stylesheets to load, then trigger print
      printWindow.onload = () => {
        // Wait a bit more for stylesheets to fully load
        setTimeout(() => {
          printWindow.print();
        }, 1000);
      };
    } else {
      throw new Error('Failed to open print window. Please allow popups for this site.');
    }
  }


  /**
   * Generate PDF using html2pdf library (if available)
   */
  public static async generatePdfWithHtml2Pdf(
    inputData: HvacFormData,
    results: HvacSpaceOutput,
    season: 'summer' | 'winter' | 'monsoon' = 'summer',
    unitSystem: UnitSystem = UnitSystem.IMPERIAL,
    dateFormat: string = 'DD/MM/YYYY'
  ): Promise<void> {
    try {
      // Dynamic import of html2pdf
      const html2pdf = (await import('html2pdf.js')).default;

      const htmlContent = this.generatePdfContent(inputData, results, season, unitSystem, dateFormat);
      
      const opt = {
        margin: 1,
        filename: `hvac-calculator-${season}-${inputData.projectName.replace(/\s+/g, '-')}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
      };

      // Create a temporary element with the HTML content
      const element = document.createElement('div');
      element.innerHTML = htmlContent;
      element.style.position = 'absolute';
      element.style.left = '-9999px';
      document.body.appendChild(element);

      await html2pdf().set(opt).from(element).save();
      
      // Clean up
      document.body.removeChild(element);
    } catch (error) {
      console.error('Error generating PDF:', error);
      throw new Error('Failed to generate PDF');
    }
  }
}

// Excel Export Service for HVAC Calculator Results
// Based on the Excel generation patterns from Hvaccalculator.md

import { HvacSpaceOutput, HvacFormData } from '@/types/hvac-calculator';
import { UNITS, HVAC_DECIMAL_PRECISION } from '@/lib/constants/hvac-constants';
import { UnitSystem } from '@/lib/constants/preferences';
import { getAreaUnitLabel, getVolumeUnitLabel, getLengthUnitLabel } from '@/lib/utils/unit-utils';

export class ExcelExportService {
  /**
   * Generate Excel workbook for HVAC calculation results
   */
  public static async generateExcelWorkbook(
    inputData: HvacFormData,
    results: HvacSpaceOutput,
    unitSystem: UnitSystem = UnitSystem.IMPERIAL
  ): Promise<Blob> {
    try {
      // Dynamic import of ExcelJS
      const ExcelJS = await import('exceljs');
      const workbook = new ExcelJS.Workbook();

      // Set workbook properties
      workbook.creator = 'HVAC Calculator';
      workbook.lastModifiedBy = 'HVAC Calculator';
      workbook.created = new Date();
      workbook.modified = new Date();

      // Create worksheets for each season
      this.createSummerWorksheet(workbook, inputData, results.space_output.mainCalculationResult, unitSystem);
      this.createWinterWorksheet(workbook, inputData, results.space_output.winterCal, unitSystem);
      this.createMonsoonWorksheet(workbook, inputData, results.space_output.monsoonCal, unitSystem);
      this.createSummaryWorksheet(workbook, inputData, results, unitSystem);

      // Generate Excel buffer
      const buffer = await workbook.xlsx.writeBuffer();
      return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    } catch (error) {
      console.error('Error generating Excel workbook:', error);
      throw new Error('Failed to generate Excel file');
    }
  }

  /**
   * Create summer calculation worksheet
   */
  private static createSummerWorksheet(
    workbook: any,
    inputData: HvacFormData,
    calculationResult: any,
    unitSystem: UnitSystem = UnitSystem.IMPERIAL
  ): void {
    const worksheet = workbook.addWorksheet('Summer Calculations');

    // Set column widths
    worksheet.columns = [
      { width: 30 },
      { width: 20 },
      { width: 15 },
    ];

    // Add title
    worksheet.mergeCells('A1:C1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'HVAC Calculator - Summer Conditions';
    titleCell.font = { size: 16, bold: true };
    titleCell.alignment = { horizontal: 'center' };

    // Add project info
    worksheet.getCell('A3').value = 'Project Information';
    worksheet.getCell('A3').font = { bold: true };
    worksheet.getCell('A4').value = 'Project Name:';
    worksheet.getCell('B4').value = inputData.projectName;
    worksheet.getCell('A5').value = 'Space Name:';
    worksheet.getCell('B5').value = inputData.space_name;
    // Get dynamic unit labels based on unit system
    const areaUnit = getAreaUnitLabel(unitSystem);
    const volumeUnit = getVolumeUnitLabel(unitSystem);
    const lengthUnit = getLengthUnitLabel(unitSystem);

    worksheet.getCell('A6').value = 'Size:';
    worksheet.getCell('B6').value = inputData.size_sqrft;
    worksheet.getCell('C6').value = areaUnit;

    // Add input data section
    this.addInputDataSection(worksheet, inputData, 8, unitSystem);

    // Add calculation results
    this.addCalculationResults(worksheet, calculationResult, 25);

    // Style the worksheet
    this.styleWorksheet(worksheet);
  }

  /**
   * Create winter calculation worksheet
   */
  private static createWinterWorksheet(
    workbook: any,
    inputData: HvacFormData,
    calculationResult: any,
    unitSystem: UnitSystem = UnitSystem.IMPERIAL
  ): void {
    const worksheet = workbook.addWorksheet('Winter Calculations');

    // Set column widths
    worksheet.columns = [
      { width: 30 },
      { width: 20 },
      { width: 15 },
    ];

    // Add title
    worksheet.mergeCells('A1:C1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'HVAC Calculator - Winter Conditions';
    titleCell.font = { size: 16, bold: true };
    titleCell.alignment = { horizontal: 'center' };

    // Add input data section
    this.addInputDataSection(worksheet, inputData, 3, unitSystem);

    // Add calculation results
    this.addCalculationResults(worksheet, calculationResult, 20);

    // Style the worksheet
    this.styleWorksheet(worksheet);
  }

  /**
   * Create monsoon calculation worksheet
   */
  private static createMonsoonWorksheet(
    workbook: any,
    inputData: HvacFormData,
    calculationResult: any,
    unitSystem: UnitSystem = UnitSystem.IMPERIAL
  ): void {
    const worksheet = workbook.addWorksheet('Monsoon Calculations');

    // Set column widths
    worksheet.columns = [
      { width: 30 },
      { width: 20 },
      { width: 15 },
    ];

    // Add title
    worksheet.mergeCells('A1:C1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'HVAC Calculator - Monsoon Conditions';
    titleCell.font = { size: 16, bold: true };
    titleCell.alignment = { horizontal: 'center' };

    // Add input data section
    this.addInputDataSection(worksheet, inputData, 3, unitSystem);

    // Add calculation results
    this.addCalculationResults(worksheet, calculationResult, 20);

    // Style the worksheet
    this.styleWorksheet(worksheet);
  }

  /**
   * Create summary worksheet
   */
  private static createSummaryWorksheet(
    workbook: any,
    inputData: HvacFormData,
    results: HvacSpaceOutput,
    unitSystem: UnitSystem = UnitSystem.IMPERIAL
  ): void {
    const worksheet = workbook.addWorksheet('Summary');

    // Set column widths
    worksheet.columns = [
      { width: 35 },
      { width: 20 },
      { width: 20 },
      { width: 20 },
    ];

    // Add title
    worksheet.mergeCells('A1:D1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'HVAC Calculator - Summary Comparison';
    titleCell.font = { size: 16, bold: true };
    titleCell.alignment = { horizontal: 'center' };

    // Add headers
    const headers = ['Parameter', 'Summer', 'Winter', 'Monsoon'];
    headers.forEach((header, index) => {
      const cell = worksheet.getCell(3, index + 1);
      cell.value = header;
      cell.font = { bold: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' }
      };
    });

    // Add comparison data
    const comparisonData = [
      ['TR (Tons of Refrigeration)', results.space_output.mainCalculationResult.TR, results.space_output.winterCal.TR, results.space_output.monsoonCal.TR],
      ['Grand Total Heat (BTU)', results.space_output.mainCalculationResult.grandTotalHeat, results.space_output.winterCal.grandTotalHeat, results.space_output.monsoonCal.grandTotalHeat],
      ['ERSH Result (BTU)', results.space_output.mainCalculationResult.ershResult, results.space_output.winterCal.ershResult, results.space_output.monsoonCal.ershResult],
      ['Dehumidification CFM', results.space_output.mainCalculationResult.dehumiDifieldCfm, results.space_output.winterCal.dehumiDifieldCfm, results.space_output.monsoonCal.dehumiDifieldCfm],
      ['Effective Sensible Heat Factor', results.space_output.mainCalculationResult.effSensibleHeatFactorEshf, results.space_output.winterCal.effSensibleHeatFactorEshf, results.space_output.monsoonCal.effSensibleHeatFactorEshf],
    ];

    comparisonData.forEach((row, rowIndex) => {
      row.forEach((value, colIndex) => {
        const cell = worksheet.getCell(4 + rowIndex, colIndex + 1);
        cell.value = typeof value === 'number' ? Number(value.toFixed(HVAC_DECIMAL_PRECISION - 2)) : value;
        if (colIndex > 0) {
          cell.numFmt = '0.00';
        }
      });
    });

    // Style the worksheet
    this.styleWorksheet(worksheet);
  }

  /**
   * Add input data section to worksheet
   */
  private static addInputDataSection(worksheet: any, inputData: HvacFormData, startRow: number, unitSystem: UnitSystem = UnitSystem.IMPERIAL): void {
    // Get dynamic unit labels based on unit system
    const areaUnit = getAreaUnitLabel(unitSystem);
    const volumeUnit = getVolumeUnitLabel(unitSystem);
    const lengthUnit = getLengthUnitLabel(unitSystem);

    const inputDataItems = [
      ['Project Name', inputData.projectName],
      ['Space Name', inputData.space_name],
      ['Size', `${inputData.size_sqrft} ${areaUnit}`],
      ['Height', `${inputData.height} ${lengthUnit}`],
      ['Volume', `${inputData.size_cuft} ${volumeUnit}`],
      ['Outside Temperature', `${inputData.outside} °F`],
      ['Room Temperature', `${inputData.room} °F`],
      ['Outside Grain Temperature', `${inputData.outsideGr} °F`],
      ['Room Grain Temperature', `${inputData.roomGr} °F`],
      ['Occupancy', `${inputData.occupancy} people`],
      ['Lighting Load', `${inputData.lighting} W/sq.ft`],
      ['Equipment Load', `${inputData.eqLoad} W/sq.ft`],
      ['Fresh Air', `${inputData.freshAir} CFM/person`],
      ['Air Change', `${inputData.AirChange} ACH`],
      ['ADP', `${inputData.selected} °F`],
    ];

    // Add section header
    const headerCell = worksheet.getCell(`A${startRow}`);
    headerCell.value = 'Input Data';
    headerCell.font = { bold: true, size: 14 };
    headerCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD0D0D0' }
    };

    // Add input data
    inputDataItems.forEach(([label, value], index) => {
      const row = startRow + 1 + index;
      worksheet.getCell(`A${row}`).value = label;
      worksheet.getCell(`B${row}`).value = value;
    });
  }

  /**
   * Add calculation results to worksheet
   */
  private static addCalculationResults(worksheet: any, calculationResult: any, startRow: number): void {
    // Add section header
    const headerCell = worksheet.getCell(`A${startRow}`);
    headerCell.value = 'Calculation Results';
    headerCell.font = { bold: true, size: 14 };
    headerCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD0D0D0' }
    };

    const results = [
      ['Solar Gain Results', ''],
      ['N Glass Heat', calculationResult.solarGainResult.solarGainNglassHeatResult, UNITS.BTU],
      ['NE Glass Heat', calculationResult.solarGainResult.solarGainNEglassHeatResult, UNITS.BTU],
      ['E Glass Heat', calculationResult.solarGainResult.solarGainEglassHeatResult, UNITS.BTU],
      ['SE Glass Heat', calculationResult.solarGainResult.solarGainSEglassHeatResult, UNITS.BTU],
      ['S Glass Heat', calculationResult.solarGainResult.solarGainSglassHeatResult, UNITS.BTU],
      ['SW Glass Heat', calculationResult.solarGainResult.solarGainSWglassHeatResult, UNITS.BTU],
      ['W Glass Heat', calculationResult.solarGainResult.solarGainWglassHeatResult, UNITS.BTU],
      ['NW Glass Heat', calculationResult.solarGainResult.solarGainNWlassHeatResult, UNITS.BTU],
      ['Sky Light Heat', calculationResult.solarGainResult.solarGainSkyLight, UNITS.BTU],
      ['', ''],
      ['Internal Heat Gain Results', ''],
      ['People Heat', calculationResult.internalHeatGainResult.internalHeatGainPeopleBtuResult, UNITS.BTU],
      ['Light Heat', calculationResult.internalHeatGainResult.internalHeatGainLightBtuResult, UNITS.BTU],
      ['Equipment Heat', calculationResult.internalHeatGainResult.internalHeatGainEqLoadBtuResult, UNITS.BTU],
      ['', ''],
      ['Main Calculation Results', ''],
      ['Room Sensible Heat (RSH)', calculationResult.roomSensibleHeatRSH, UNITS.BTU],
      ['ERSH Result', calculationResult.ershResult, UNITS.BTU],
      ['Effective Room Total Heat (ERTH)', calculationResult.effectiveRoomTotalHeatErthSummer, UNITS.BTU],
      ['Grand Total Heat', calculationResult.grandTotalHeat, UNITS.BTU],
      ['TR (Tons of Refrigeration)', calculationResult.TR, UNITS.TR],
      ['Dehumidification CFM', calculationResult.dehumiDifieldCfm, UNITS.CFM],
      ['Effective Sensible Heat Factor (ESHF)', calculationResult.effSensibleHeatFactorEshf, ''],
    ];

    results.forEach(([label, value, unit], index) => {
      const row = startRow + 1 + index;
      worksheet.getCell(`A${row}`).value = label;
      if (value !== '') {
        worksheet.getCell(`B${row}`).value = typeof value === 'number' ? Number(value.toFixed(HVAC_DECIMAL_PRECISION)) : value;
        if (unit) {
          worksheet.getCell(`C${row}`).value = unit;
        }
      }
    });
  }

  /**
   * Style worksheet
   */
  private static styleWorksheet(worksheet: any): void {
    // Add borders to all cells with data
    const rowCount = worksheet.rowCount;
    const colCount = worksheet.columnCount;

    for (let row = 1; row <= rowCount; row++) {
      for (let col = 1; col <= colCount; col++) {
        const cell = worksheet.getCell(row, col);
        if (cell.value !== null && cell.value !== undefined && cell.value !== '') {
          cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          };
        }
      }
    }
  }

  /**
   * Download Excel file
   */
  public static async downloadExcel(
    inputData: HvacFormData,
    results: HvacSpaceOutput,
    unitSystem: UnitSystem = UnitSystem.IMPERIAL
  ): Promise<void> {
    try {
      const blob = await this.generateExcelWorkbook(inputData, results, unitSystem);
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `hvac-calculator-${inputData.projectName.replace(/\s+/g, '-')}-${new Date().toISOString().split('T')[0]}.xlsx`;
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading Excel file:', error);
      throw new Error('Failed to download Excel file');
    }
  }
}

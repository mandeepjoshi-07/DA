import { PipeEntry, PipeStageData, PIPE_SIZES, getPipeSizeFromFlow, CLOSED_THRESHOLDS, TFA_THRESHOLDS, OPEN_THRESHOLDS, ThresholdMapping } from '@/lib/utils/pipe-calculation-utils';

export class PipeExcelExportService {
  /**
   * Generate Excel for only the currently selected system + its summary
   */
  public static async generateSingleSystemExcel(data: PipeStageData, systemKey: 'closed' | 'tfa' | 'open'): Promise<Blob> {
    try {
      const ExcelJS = await import('exceljs');
      const workbook = new ExcelJS.Workbook();
      workbook.created = new Date();
      workbook.modified = new Date();
      const worksheet = workbook.addWorksheet('Pipe Recommendation');
      worksheet.properties.defaultColWidth = 12;

      let currentRow = 1;

      if (systemKey === 'closed') {
        this.addSystemSection(worksheet, 'PIPE SELECTION PROGRAM FOR CLOSED SYSTEM', data.closedSystem, 2.44, currentRow, CLOSED_THRESHOLDS);
      } else if (systemKey === 'tfa') {
        this.addSystemSection(worksheet, 'PIPE SELECTION FOR TFA', data.tfaSystem, 2.40, currentRow, TFA_THRESHOLDS);
      } else {
        this.addSystemSection(worksheet, 'PIPE SELECTION FOR OPEN SYSTEM', data.openSystem, 4.00, currentRow, OPEN_THRESHOLDS);
      }

      const buffer = await workbook.xlsx.writeBuffer();
      return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    } catch (error) {
      console.error('Error generating single-system Excel:', error);
      throw new Error('Failed to generate Excel file');
    }
  }

  /**
   * Generate Excel workbook for Pipe Recommendation results
   */
  public static async generateExcelWorkbook(data: PipeStageData): Promise<Blob> {
    try {
      const ExcelJS = await import('exceljs');
      const workbook = new ExcelJS.Workbook();

      workbook.creator = 'HVAC Calculator';
      workbook.lastModifiedBy = 'HVAC Calculator';
      workbook.created = new Date();
      workbook.modified = new Date();

      const worksheet = workbook.addWorksheet('Pipe Recommendation');

      // Define default row/col styling
      worksheet.properties.defaultColWidth = 12;

      let currentRow = 1;

      // 1. Closed System
      currentRow = this.addSystemSection(worksheet, 'PIPE SELECTION PROGRAM FOR CLOSED SYSTEM', data.closedSystem, 2.44, currentRow, CLOSED_THRESHOLDS);
      currentRow += 2;

      // 2. TFA System
      currentRow = this.addSystemSection(worksheet, 'PIPE SELECTION FOR TFA', data.tfaSystem, 2.40, currentRow, TFA_THRESHOLDS);
      currentRow += 2;

      // 3. Open System
      currentRow = this.addSystemSection(worksheet, 'PIPE SELECTION FOR OPEN', data.openSystem, 4.00, currentRow, OPEN_THRESHOLDS);
      currentRow += 2;

      // 4. Summary
      this.addSummarySection(worksheet, data, currentRow);

      const buffer = await workbook.xlsx.writeBuffer();
      return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    } catch (error) {
      console.error('Error generating Pipe Excel file:', error);
      throw new Error('Failed to generate Excel file');
    }
  }

  private static addSystemSection(
    worksheet: any,
    title: string,
    entries: PipeEntry[],
    multiplier: number,
    startRow: number,
    mapping: ThresholdMapping
  ): number {
    // Title
    worksheet.mergeCells(`B${startRow}:U${startRow}`);
    const titleCell = worksheet.getCell(`B${startRow}`);
    titleCell.value = title;
    titleCell.font = { bold: true, size: 14 };
    titleCell.alignment = { horizontal: 'center' };
    
    startRow += 2;

    // Headers
    const headers = ['S.NO', 'TR', 'TOTAL TR', 'PUMP GPM'];
    PIPE_SIZES.forEach(size => headers.push(`${size} mm dia`));

    const headerRow = worksheet.getRow(startRow);
    headers.forEach((header, index) => {
      const cell = headerRow.getCell(index + 2); // Start from column B
      cell.value = header;
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });

    startRow++;

    // Data Rows
    let progressiveTr = 0;
    
    entries.forEach((entry, idx) => {
      const row = worksheet.getRow(startRow);
      
      progressiveTr += entry.tr;
      const gpm = progressiveTr * multiplier;
      const recommendedSize = getPipeSizeFromFlow(gpm, mapping);

      // S.No
      row.getCell(2).value = idx + 1;
      // O.U TR
      row.getCell(3).value = entry.tr;
      // TOTAL TR
      row.getCell(4).value = progressiveTr;
      // PUMP GPM
      row.getCell(5).value = gpm;

      // Pipe Sizes — matches Excel IF() logic: value if match, FALSE if not
      PIPE_SIZES.forEach((size, sIdx) => {
        const cell = row.getCell(6 + sIdx);
        if (size === recommendedSize) {
          cell.value = entry.qtyInRm || 0;
          cell.font = { bold: true };
        } else {
          cell.value = 'FALSE';
        }
      });

      // Styling
      for (let i = 2; i <= 5 + PIPE_SIZES.length; i++) {
        const cell = row.getCell(i);
        cell.alignment = { horizontal: 'center' };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
      }
      
      startRow++;
    });

    return startRow;
  }

  private static addSummarySection(worksheet: any, data: PipeStageData, startRow: number) {
    worksheet.mergeCells(`B${startRow}:U${startRow}`);
    const titleCell = worksheet.getCell(`B${startRow}`);
    titleCell.value = 'SUMMARY:-';
    titleCell.font = { bold: true, size: 14 };
    
    startRow += 2;

    const headers = ['M.O.C', 'Make', 'CLASS'];
    PIPE_SIZES.forEach(size => headers.push(`${size} mm dia`));
    
    const headerRow = worksheet.getRow(startRow);
    headers.forEach((header, index) => {
      const cell = headerRow.getCell(index + 2);
      cell.value = header;
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center' };
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
    });

    startRow++;

    // Compute totals
    const totals = new Map<number, number>();
    PIPE_SIZES.forEach(s => totals.set(s, 0));

    const aggregateEntries = (entries: PipeEntry[], multiplier: number, mapping: ThresholdMapping) => {
      let progressiveTr = 0;
      entries.forEach(entry => {
        progressiveTr += entry.tr;
        const gpm = progressiveTr * multiplier;
        const size = getPipeSizeFromFlow(gpm, mapping);
        totals.set(size, (totals.get(size) || 0) + entry.qtyInRm);
      });
    };

    aggregateEntries(data.closedSystem, 2.44, CLOSED_THRESHOLDS);
    aggregateEntries(data.tfaSystem, 2.40, TFA_THRESHOLDS);
    aggregateEntries(data.openSystem, 4.00, OPEN_THRESHOLDS);

    // Qty row
    const qtyRow = worksheet.getRow(startRow);
    qtyRow.getCell(2).value = 'MS Heavy Duty';
    qtyRow.getCell(3).value = 'JINDAL (HISSAR)';
    qtyRow.getCell(4).value = 'C Class';
    
    PIPE_SIZES.forEach((size, idx) => {
      const qty = totals.get(size) || 0;
      const cell = qtyRow.getCell(5 + idx);
      cell.value = qty > 0 ? qty : '-';
      cell.alignment = { horizontal: 'center' };
    });

    styleRow(qtyRow, 2, 4 + PIPE_SIZES.length);
    startRow++;

    // Wastage row
    const wastageRow = worksheet.getRow(startRow);
    wastageRow.getCell(4).value = `Wastage @ ${data.wastagePercentage}%`;
    
    PIPE_SIZES.forEach((size, idx) => {
      const qty = totals.get(size) || 0;
      const wastage = qty > 0 ? Number((qty * (data.wastagePercentage / 100)).toFixed(2)) : 0;
      const cell = wastageRow.getCell(5 + idx);
      cell.value = wastage > 0 ? wastage : '-';
      cell.alignment = { horizontal: 'center' };
    });
    
    styleRow(wastageRow, 2, 4 + PIPE_SIZES.length);
    startRow++;

    // Total row
    const totalRow = worksheet.getRow(startRow);
    totalRow.getCell(4).value = 'Total Qty';
    totalRow.getCell(4).font = { bold: true };
    
    PIPE_SIZES.forEach((size, idx) => {
      const qty = totals.get(size) || 0;
      const total = qty > 0 ? Math.ceil(qty * (1 + data.wastagePercentage / 100)) : 0;
      const cell = totalRow.getCell(5 + idx);
      cell.value = total > 0 ? total : '-';
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center' };
    });

    styleRow(totalRow, 2, 4 + PIPE_SIZES.length);

    function styleRow(row: any, startCol: number, endCol: number) {
      for (let i = startCol; i <= endCol; i++) {
        row.getCell(i).border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
      }
    }
  }
}

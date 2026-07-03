import * as XLSX from "xlsx-js-style"
import {
  computeMinStockRecommendation,
  getStockStatus,
  type InventoryItem,
  type AbcClass,
  type AbcSummaryResult,
} from "./abc-analysis"

function formatDate(): string {
  return new Date().toISOString().split("T")[0]
}

function buildRows(items: InventoryItem[], abcMap: Record<string, AbcClass>) {
  return items.map(item => {
    const cls = abcMap[item.id]
    const unitPrice = item.unitPrice ?? item.latestPrice ?? 0
    const inventoryValue = (item.quantity || 0) * unitPrice
    const stockStatus = getStockStatus(item.quantity, item.minStock)
    const recommended = cls ? computeMinStockRecommendation(item, cls) : item.minStock
    return {
      Name: item.name,
      Category: item.category,
      Quantity: item.quantity,
      Unit: item.unit,
      "Unit Price": unitPrice,
      "Total Value": inventoryValue,
      "ABC Class": cls ?? "-",
      "Stock Status": stockStatus,
      Supplier: item.supplier?.name ?? "-",
      "Current Min Stock": item.minStock,
      "Recommended Min Stock": recommended,
      SKU: item.sku ?? "-",
      Brand: item.brand ?? "-",
      Model: item.model ?? "-",
      Location: item.location ?? "-",
      Status: item.status,
    }
  })
}

// ─── Style constants ──────────────────────────────────────────────────────────

const BLUE_HEADER = {
  font: { bold: true, color: { rgb: "FFFFFF" }, sz: 11 },
  fill: { fgColor: { rgb: "1E40AF" } },
  alignment: { horizontal: "center", vertical: "center" },
}

const TITLE_STYLE = { font: { bold: true, sz: 14, color: { rgb: "1E3A8A" } } }
const SECTION_STYLE = { font: { bold: true, sz: 12, color: { rgb: "1E3A8A" } } }
const META_STYLE = { font: { sz: 10, italic: true, color: { rgb: "6B7280" } } }

const ABC_BG: Record<AbcClass, string> = { A: "FEE2E2", B: "FEF9C3", C: "DCFCE7" }
const ABC_FG: Record<AbcClass, string> = { A: "B91C1C", B: "A16207", C: "15803D" }

function cell(v: any, s: object): object {
  return { v, t: typeof v === "number" ? "n" : "s", s }
}

function hdr(v: string): object {
  return cell(v, BLUE_HEADER)
}

// ─── Excel export ─────────────────────────────────────────────────────────────

export function exportToCsv(
  items: InventoryItem[],
  abcMap: Record<string, AbcClass>,
  tabName: string,
  formatCurrency?: (v: number) => string,
  dateFormat: string = 'DD/MM/YYYY'
): void {
  function fmtDateNow(): string {
    const d = new Date()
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
  const fmt = formatCurrency ?? ((v: number) => v.toFixed(2))
  const wb = XLSX.utils.book_new()
  const ws: any = {}
  let r = 0

  // Title
  ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell("ABC Inventory Analysis Report", TITLE_STYLE); r++
  ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell(`Generated: ${fmtDateNow()}  |  Tab: ${tabName}`, META_STYLE); r += 2

  // ABC Summary heading
  ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell("ABC Summary", SECTION_STYLE); r++

  // Summary table header
  ;["Class", "Label", "Items", "Total Value", "% of Value"].forEach((h, c) => {
    ws[XLSX.utils.encode_cell({ r, c })] = hdr(h)
  }); r++

  // Compute groups
  const groups: Record<AbcClass, { count: number; value: number }> = {
    A: { count: 0, value: 0 }, B: { count: 0, value: 0 }, C: { count: 0, value: 0 },
  }
  for (const item of items) {
    const cls = abcMap[item.id] ?? "C"
    groups[cls].count++
    groups[cls].value += (item.quantity || 0) * (item.unitPrice ?? item.latestPrice ?? 0)
  }
  const totalValue = groups.A.value + groups.B.value + groups.C.value
  const labels: Record<AbcClass, string> = { A: "High Value", B: "Moderate", C: "Low Value" }

  for (const cls of ["A", "B", "C"] as AbcClass[]) {
    const pct = totalValue > 0 ? `${(groups[cls].value / totalValue * 100).toFixed(1)}%` : "0.0%"
    const s = { font: { bold: true, sz: 10, color: { rgb: ABC_FG[cls] } }, fill: { fgColor: { rgb: ABC_BG[cls] } } }
    ;[`Class ${cls}`, labels[cls], groups[cls].count, fmt(groups[cls].value), pct].forEach((v, c) => {
      ws[XLSX.utils.encode_cell({ r, c })] = cell(v, s)
    }); r++
  }
  r++ // blank row

  // Inventory Items heading
  ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell("Inventory Items", SECTION_STYLE); r++

  // Items table header
  ;["Name", "Category", "Qty", "Unit Price", "Total Value", "ABC Class", "Stock Status", "Supplier"].forEach((h, c) => {
    ws[XLSX.utils.encode_cell({ r, c })] = hdr(h)
  }); r++

  // Items rows
  for (const row_ of buildRows(items, abcMap)) {
    const cls = row_["ABC Class"] as AbcClass | "-"
    const bg = cls !== "-" ? ABC_BG[cls] : "FFFFFF"
    const fg = cls !== "-" ? ABC_FG[cls] : "111827"
    const base = { font: { sz: 10 }, fill: { fgColor: { rgb: bg } } }
    const right = { ...base, alignment: { horizontal: "right" } }
    const abcStyle = { font: { bold: true, sz: 10, color: { rgb: fg } }, fill: { fgColor: { rgb: bg } }, alignment: { horizontal: "center" } }

    ;[
      [row_.Name, base],
      [row_.Category, base],
      [row_.Quantity, right],
      [fmt(row_["Unit Price"]), right],
      [fmt(row_["Total Value"]), right],
      [row_["ABC Class"], abcStyle],
      [row_["Stock Status"], base],
      [row_.Supplier, base],
    ].forEach(([v, s]: any, c) => {
      ws[XLSX.utils.encode_cell({ r, c })] = cell(v, s)
    }); r++
  }

  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: r - 1, c: 7 } })
  ws["!cols"] = [
    { wch: 30 }, { wch: 16 }, { wch: 8 }, { wch: 14 },
    { wch: 14 }, { wch: 10 }, { wch: 14 }, { wch: 22 },
  ]

  XLSX.utils.book_append_sheet(wb, ws, "ABC Analysis")
  XLSX.writeFile(wb, `duct-abc-analysis-${formatDate()}.xlsx`)
}

// ─── PDF export ───────────────────────────────────────────────────────────────

export function exportToPdf(
  items: InventoryItem[],
  abcMap: Record<string, AbcClass>,
  summary: AbcSummaryResult,
  tabName: string,
  formatCurrency?: (v: number) => string,
  dateFormat: string = 'DD/MM/YYYY'
): void {
  function fmtDateNow(): string {
    const d = new Date()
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
  Promise.all([import("jspdf"), import("jspdf-autotable")]).then(
    ([{ default: jsPDF }, { default: autoTable }]) => {
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" })
      const fmt = formatCurrency ?? ((v: number) => v.toFixed(2))
      const totalValue = summary.totalValue

      doc.setFontSize(16)
      doc.setFont("helvetica", "bold")
      doc.text("ABC Inventory Analysis Report", 14, 18)
      doc.setFontSize(10)
      doc.setFont("helvetica", "normal")
      doc.text(`Generated: ${fmtDateNow()}  |  Tab: ${tabName}`, 14, 25)

      doc.setFontSize(12)
      doc.setFont("helvetica", "bold")
      doc.text("ABC Summary", 14, 34)

      autoTable(doc, {
        startY: 38,
        head: [["Class", "Label", "Items", "Total Value", "% of Value"]],
        body: (["A", "B", "C"] as AbcClass[]).map(cls => [
          `Class ${cls}`,
          cls === "A" ? "High Value" : cls === "B" ? "Moderate" : "Low Value",
          summary.groups[cls].count,
          fmt(summary.groups[cls].value),
          totalValue > 0 ? `${(summary.groups[cls].value / totalValue * 100).toFixed(1)}%` : "0.0%",
        ]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [30, 64, 175] },
        columnStyles: { 0: { fontStyle: "bold" } },
        margin: { left: 14, right: 14 },
      })

      const afterSummary = (doc as any).lastAutoTable.finalY + 8

      doc.setFontSize(12)
      doc.setFont("helvetica", "bold")
      doc.text("Inventory Items", 14, afterSummary)

      const rows = buildRows(items, abcMap)
      autoTable(doc, {
        startY: afterSummary + 4,
        head: [["Name", "Category", "Qty", "Unit Price", "Total Value", "ABC", "Stock Status", "Supplier"]],
        body: rows.map(row => [
          row.Name, row.Category, row.Quantity,
          fmt(row["Unit Price"]), fmt(row["Total Value"]),
          row["ABC Class"], row["Stock Status"], row.Supplier,
        ]),
        styles: { fontSize: 8, overflow: "linebreak" },
        headStyles: { fillColor: [30, 64, 175] },
        columnStyles: { 5: { fontStyle: "bold" } },
        didParseCell: (data: any) => {
          if (data.section === "body" && data.column.index === 5) {
            const cls = data.cell.raw
            if (cls === "A") data.cell.styles.textColor = [185, 28, 28]
            else if (cls === "B") data.cell.styles.textColor = [161, 98, 7]
            else if (cls === "C") data.cell.styles.textColor = [21, 128, 61]
          }
        },
        margin: { left: 14, right: 14 },
      })

      doc.save(`duct-abc-analysis-${formatDate()}.pdf`)
    }
  )
}

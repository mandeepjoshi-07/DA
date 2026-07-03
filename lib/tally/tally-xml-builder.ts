import { prisma } from "@/lib/db"

/**
 * Tally Prime XML Builder
 * Generates Tally-compatible XML for export
 */

interface TallyGroup {
  name: string
  parent?: string
  alias?: string
}

interface TallyLedger {
  name: string
  parent: string
  openingBalance?: number
  openingBalanceType?: "Dr" | "Cr"
  alias?: string
  address?: string
  country?: string
  pincode?: string
  phone?: string
  email?: string
}

interface TallyVoucher {
  voucherType: string
  date: string // DD-MM-YYYY format
  voucherNumber?: string
  reference?: string
  narration?: string
  entries: Array<{
    ledgerName: string
    amount: number
    entryType: "Dr" | "Cr"
    narration?: string
  }>
}

/**
 * Escape XML special characters
 */
function escapeXml(text: string): string {
  if (!text) return ""
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

/**
 * Format date to DD-MM-YYYY for Tally
 */
function formatTallyDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date
  const day = String(d.getDate()).padStart(2, "0")
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const year = d.getFullYear()
  return `${day}-${month}-${year}`
}

/**
 * Format amount for Tally (2 decimal places)
 */
function formatTallyAmount(amount: number | string): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount
  return num.toFixed(2)
}

/**
 * Generate Tally XML for Account Groups
 */
export async function generateGroupsXML(companyId: string): Promise<string> {
  const groups = await prisma.accountGroup.findMany({
    where: { companyId, isSystem: false },
    include: {
      parent: true,
    },
    orderBy: { name: "asc" },
  })

  if (groups.length === 0) return ""

  let xml = ""

  for (const group of groups) {
    xml += "  <GROUP>\n"
    xml += `    <NAME>${escapeXml(group.name)}</NAME>\n`
    if (group.parent) {
      xml += `    <PARENT>${escapeXml(group.parent.name)}</PARENT>\n`
    }
    if (group.code) {
      xml += `    <GUID>${escapeXml(group.code)}</GUID>\n`
    }
    xml += "  </GROUP>\n"
  }

  return xml
}

/**
 * Generate Tally XML for Ledgers (Account Heads)
 */
export async function generateLedgersXML(companyId: string): Promise<string> {
  const accountHeads = await prisma.accountHead.findMany({
    where: { companyId, isActive: true },
    include: {
      accountGroup: true,
    },
    orderBy: { name: "asc" },
  })

  if (accountHeads.length === 0) return ""

  let xml = ""

  for (const head of accountHeads) {
    xml += "  <LEDGER>\n"
    xml += `    <NAME>${escapeXml(head.name)}</NAME>\n`
    xml += `    <PARENT>${escapeXml(head.accountGroup.name)}</PARENT>\n`

    // Opening Balance
    const openingBalance = parseFloat(head.openingBalance.toString())
    if (openingBalance !== 0) {
      xml += `    <OPENINGBALANCE>${formatTallyAmount(openingBalance)}</OPENINGBALANCE>\n`
      xml += `    <OPENINGBALANCETYPE>${head.openingBalanceType === "debit" ? "Dr" : "Cr"}</OPENINGBALANCETYPE>\n`
    }

    if (head.code) {
      xml += `    <GUID>${escapeXml(head.code)}</GUID>\n`
    }

    if (head.notes) {
      xml += `    <ADDRESS>${escapeXml(head.notes)}</ADDRESS>\n`
    }
    xml += "  </LEDGER>\n"
  }

  return xml
}

/**
 * Generate Tally XML for Vouchers
 */
export async function generateVouchersXML(
  companyId: string,
  dateRange?: { from?: string; to?: string }
): Promise<string> {
  const where: any = {
    companyId,
    status: "approved", // Only export approved vouchers
  }

  if (dateRange?.from || dateRange?.to) {
    where.date = {}
    if (dateRange.from) {
      where.date.gte = new Date(dateRange.from)
    }
    if (dateRange.to) {
      where.date.lte = new Date(dateRange.to)
    }
  }

  const vouchers = await prisma.voucher.findMany({
    where,
    include: {
      entries: {
        include: {
          accountHead: true,
        },
      },
    },
    orderBy: { date: "asc" },
  })

  if (vouchers.length === 0) return ""

  // Map voucher types to Tally voucher types
  const tallyVoucherTypeMap: Record<string, string> = {
    payment: "Payment",
    receipt: "Receipt",
    journal: "Journal",
    contra: "Contra",
    sales: "Sales",
    purchase: "Purchase",
  }

  let xml = ""

  for (const voucher of vouchers) {
    const tallyType = tallyVoucherTypeMap[voucher.voucherType] || "Journal"
    xml += "  <VOUCHER>\n"
    xml += `    <VCHTYPE>${tallyType}</VCHTYPE>\n`
    xml += `    <DATE>${formatTallyDate(voucher.date)}</DATE>\n`

    if (voucher.voucherNumber) {
      xml += `    <VOUCHERNUMBER>${escapeXml(voucher.voucherNumber)}</VOUCHERNUMBER>\n`
    }

    if (voucher.referenceNo) {
      xml += `    <REFERENCE>${escapeXml(voucher.referenceNo)}</REFERENCE>\n`
    }

    if (voucher.narration) {
      xml += `    <NARRATION>${escapeXml(voucher.narration)}</NARRATION>\n`
    }

    // Voucher entries
    for (const entry of voucher.entries) {
      xml += "    <ALLLEDGERENTRIES.LIST>\n"
      xml += `      <LEDGERNAME>${escapeXml(entry.accountHead.name)}</LEDGERNAME>\n`
      xml += `      <AMOUNT>${formatTallyAmount(entry.amount)}</AMOUNT>\n`
      if (entry.entryType === "debit") {
        xml += "      <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>\n"
      } else {
        xml += "      <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>\n"
      }
      if (entry.narration) {
        xml += `      <NARRATION>${escapeXml(entry.narration)}</NARRATION>\n`
      }
      xml += "    </ALLLEDGERENTRIES.LIST>\n"
    }
    xml += "  </VOUCHER>\n"
  }

  return xml
}

/**
 * Generate complete Tally XML envelope for master data export
 */
export async function generateMasterDataXML(companyId: string): Promise<string> {
  const groupsXML = await generateGroupsXML(companyId)
  const ledgersXML = await generateLedgersXML(companyId)

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
  xml += '<ENVELOPE>\n'
  xml += "  <HEADER>\n"
  xml += "    <VERSION>1</VERSION>\n"
  xml += "    <TALLYREQUEST>Import</TALLYREQUEST>\n"
  xml += "    <TYPE>Data</TYPE>\n"
  xml += "    <ID>All Masters</ID>\n"
  xml += "  </HEADER>\n"
  xml += "  <BODY>\n"
  xml += "    <DESC>\n"
  xml += "      <STATICVARIABLES>\n"
  xml += '        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>\n'
  xml += "      </STATICVARIABLES>\n"
  xml += "    </DESC>\n"
  xml += "    <DATA>\n"
  xml += "      <TALLYMESSAGE>\n"

  if (groupsXML) {
    xml += groupsXML
  }

  if (ledgersXML) {
    xml += ledgersXML
  }

  xml += "      </TALLYMESSAGE>\n"
  xml += "    </DATA>\n"
  xml += "  </BODY>\n"
  xml += "</ENVELOPE>"

  return xml
}

/**
 * Generate complete Tally XML envelope for ledger export
 */
export async function generateLedgerDataXML(companyId: string): Promise<string> {
  const ledgersXML = await generateLedgersXML(companyId)

  if (!ledgersXML) {
    return ""
  }

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
  xml += '<ENVELOPE>\n'
  xml += "  <HEADER>\n"
  xml += "    <VERSION>1</VERSION>\n"
  xml += "    <TALLYREQUEST>Import</TALLYREQUEST>\n"
  xml += "    <TYPE>Data</TYPE>\n"
  xml += "    <ID>All Ledgers</ID>\n"
  xml += "  </HEADER>\n"
  xml += "  <BODY>\n"
  xml += "    <DESC>\n"
  xml += "      <STATICVARIABLES>\n"
  xml += '        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>\n'
  xml += "      </STATICVARIABLES>\n"
  xml += "    </DESC>\n"
  xml += "    <DATA>\n"
  xml += "      <TALLYMESSAGE>\n"
  xml += ledgersXML
  xml += "      </TALLYMESSAGE>\n"
  xml += "    </DATA>\n"
  xml += "  </BODY>\n"
  xml += "</ENVELOPE>"

  return xml
}

/**
 * Generate complete Tally XML envelope for voucher export
 */
export async function generateVoucherDataXML(
  companyId: string,
  dateRange?: { from?: string; to?: string }
): Promise<string> {
  const vouchersXML = await generateVouchersXML(companyId, dateRange)

  if (!vouchersXML) {
    return ""
  }

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
  xml += '<ENVELOPE>\n'
  xml += "  <HEADER>\n"
  xml += "    <VERSION>1</VERSION>\n"
  xml += "    <TALLYREQUEST>Import</TALLYREQUEST>\n"
  xml += "    <TYPE>Data</TYPE>\n"
  xml += "    <ID>All Vouchers</ID>\n"
  xml += "  </HEADER>\n"
  xml += "  <BODY>\n"
  xml += "    <DESC>\n"
  xml += "      <STATICVARIABLES>\n"
  xml += '        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>\n'
  xml += "      </STATICVARIABLES>\n"
  xml += "    </DESC>\n"
  xml += "    <DATA>\n"
  xml += "      <TALLYMESSAGE>\n"
  xml += vouchersXML
  xml += "      </TALLYMESSAGE>\n"
  xml += "    </DATA>\n"
  xml += "  </BODY>\n"
  xml += "</ENVELOPE>"

  return xml
}

/**
 * Generate complete Tally XML for full export (masters + vouchers)
 */
export async function generateFullExportXML(
  companyId: string,
  dateRange?: { from?: string; to?: string }
): Promise<string> {
  const masterXML = await generateMasterDataXML(companyId)
  const voucherXML = await generateVoucherDataXML(companyId, dateRange)

  // Combine both XMLs by merging the TALLYMESSAGE sections
  const masterMatch = masterXML.match(/<TALLYMESSAGE>([\s\S]*?)<\/TALLYMESSAGE>/)
  const voucherMatch = voucherXML.match(/<TALLYMESSAGE>([\s\S]*?)<\/TALLYMESSAGE>/)

  let combinedContent = ""
  if (masterMatch) {
    combinedContent += masterMatch[1]
  }
  if (voucherMatch) {
    combinedContent += voucherMatch[1]
  }

  if (!combinedContent) {
    return ""
  }

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
  xml += '<ENVELOPE>\n'
  xml += "  <HEADER>\n"
  xml += "    <VERSION>1</VERSION>\n"
  xml += "    <TALLYREQUEST>Import</TALLYREQUEST>\n"
  xml += "    <TYPE>Data</TYPE>\n"
  xml += "    <ID>All Masters</ID>\n" // Use standard ID (this is for import, not export request)
  xml += "  </HEADER>\n"
  xml += "  <BODY>\n"
  xml += "    <DESC>\n"
  xml += "      <STATICVARIABLES>\n"
  xml += '        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>\n'
  xml += "      </STATICVARIABLES>\n"
  xml += "    </DESC>\n"
  xml += "    <DATA>\n"
  xml += "      <TALLYMESSAGE>\n"
  xml += combinedContent
  xml += "      </TALLYMESSAGE>\n"
  xml += "    </DATA>\n"
  xml += "  </BODY>\n"
  xml += "</ENVELOPE>"

  return xml
}


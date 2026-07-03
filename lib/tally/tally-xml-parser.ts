import { prisma } from "@/lib/db"
import { parseString } from "xml2js"

/**
 * Tally Prime XML Parser
 * Parses Tally XML and imports data into the system
 */

interface ParsedGroup {
  name: string
  parent?: string
  code?: string
}

interface ParsedLedger {
  name: string
  parent: string
  openingBalance?: number
  openingBalanceType?: "debit" | "credit"
  code?: string
  address?: string
}

interface ParsedVoucher {
  voucherType: string
  date: string
  voucherNumber?: string
  reference?: string
  narration?: string
  entries: Array<{
    ledgerName: string
    amount: number
    entryType: "debit" | "credit"
    narration?: string
  }>
}

/**
 * Parse Tally date (DD-MM-YYYY) to Date object
 */
function parseTallyDate(dateStr: string): Date {
  const [day, month, year] = dateStr.split("-").map(Number)
  return new Date(year, month - 1, day)
}

/**
 * Parse Tally amount string to number
 */
function parseTallyAmount(amountStr: string): number {
  return parseFloat(amountStr) || 0
}

/**
 * Parse Tally XML string
 */
async function parseXML(xmlData: string): Promise<any> {
  return new Promise((resolve, reject) => {
    parseString(xmlData, { explicitArray: false, mergeAttrs: true }, (err, result) => {
      if (err) reject(err)
      else resolve(result)
    })
  })
}

/**
 * Extract groups from Tally XML
 */
function extractGroups(xmlData: any): ParsedGroup[] {
  const groups: ParsedGroup[] = []

  try {
    const envelope = xmlData.ENVELOPE
    if (!envelope || !envelope.BODY || !envelope.BODY.DATA) return groups

    const data = envelope.BODY.DATA
    const tallyMessage = data.TALLYMESSAGE
    if (!tallyMessage) return groups

    // Handle both single group and array of groups
    let groupList: any[] = []
    if (Array.isArray(tallyMessage.GROUP)) {
      groupList = tallyMessage.GROUP
    } else if (tallyMessage.GROUP) {
      groupList = [tallyMessage.GROUP]
    }

    for (const group of groupList) {
      if (group.NAME) {
        groups.push({
          name: typeof group.NAME === "string" ? group.NAME : group.NAME._ || group.NAME,
          parent: group.PARENT
            ? typeof group.PARENT === "string"
              ? group.PARENT
              : group.PARENT._ || group.PARENT
            : undefined,
          code: group.GUID
            ? typeof group.GUID === "string"
              ? group.GUID
              : group.GUID._ || group.GUID
            : undefined,
        })
      }
    }
  } catch (error) {
    console.error("Error extracting groups:", error)
  }

  return groups
}

/**
 * Extract ledgers from Tally XML
 */
function extractLedgers(xmlData: any): ParsedLedger[] {
  const ledgers: ParsedLedger[] = []

  try {
    const envelope = xmlData.ENVELOPE
    if (!envelope || !envelope.BODY || !envelope.BODY.DATA) return ledgers

    const data = envelope.BODY.DATA
    const tallyMessage = data.TALLYMESSAGE
    if (!tallyMessage) return ledgers

    // Handle both single ledger and array of ledgers
    let ledgerList: any[] = []
    if (Array.isArray(tallyMessage.LEDGER)) {
      ledgerList = tallyMessage.LEDGER
    } else if (tallyMessage.LEDGER) {
      ledgerList = [tallyMessage.LEDGER]
    }

    for (const ledger of ledgerList) {
      const name = typeof ledger.NAME === "string" ? ledger.NAME : ledger.NAME?._ || ledger.NAME
      const parent = ledger.PARENT
        ? typeof ledger.PARENT === "string"
          ? ledger.PARENT
          : ledger.PARENT._ || ledger.PARENT
        : undefined

      if (name && parent) {
        const openingBalanceStr = ledger.OPENINGBALANCE
          ? typeof ledger.OPENINGBALANCE === "string"
            ? ledger.OPENINGBALANCE
            : ledger.OPENINGBALANCE._ || ledger.OPENINGBALANCE
          : "0"
        const openingBalance = parseTallyAmount(openingBalanceStr)
        const openingBalanceTypeStr = ledger.OPENINGBALANCETYPE
          ? typeof ledger.OPENINGBALANCETYPE === "string"
            ? ledger.OPENINGBALANCETYPE
            : ledger.OPENINGBALANCETYPE._ || ledger.OPENINGBALANCETYPE
          : "Dr"
        const openingBalanceType = openingBalanceTypeStr === "Cr" ? "credit" : "debit"

        ledgers.push({
          name,
          parent,
          openingBalance: openingBalance !== 0 ? openingBalance : undefined,
          openingBalanceType: openingBalance !== 0 ? openingBalanceType : undefined,
          code: ledger.GUID
            ? typeof ledger.GUID === "string"
              ? ledger.GUID
              : ledger.GUID._ || ledger.GUID
            : undefined,
          address: ledger.ADDRESS
            ? typeof ledger.ADDRESS === "string"
              ? ledger.ADDRESS
              : ledger.ADDRESS._ || ledger.ADDRESS
            : undefined,
        })
      }
    }
  } catch (error) {
    console.error("Error extracting ledgers:", error)
  }

  return ledgers
}

/**
 * Extract vouchers from Tally XML
 */
function extractVouchers(xmlData: any): ParsedVoucher[] {
  const vouchers: ParsedVoucher[] = []

  try {
    const envelope = xmlData.ENVELOPE
    if (!envelope || !envelope.BODY || !envelope.BODY.DATA) return vouchers

    const data = envelope.BODY.DATA
    const tallyMessage = data.TALLYMESSAGE
    if (!tallyMessage) return vouchers

    // Handle both single voucher and array of vouchers
    let voucherList: any[] = []
    if (Array.isArray(tallyMessage.VOUCHER)) {
      voucherList = tallyMessage.VOUCHER
    } else if (tallyMessage.VOUCHER) {
      voucherList = [tallyMessage.VOUCHER]
    }

    // Map Tally voucher types to our system
    const voucherTypeMap: Record<string, string> = {
      Payment: "payment",
      Receipt: "receipt",
      Journal: "journal",
      Contra: "contra",
      Sales: "sales",
      Purchase: "purchase",
    }

    for (const voucher of voucherList) {
      const vchType = voucher.VCHTYPE
        ? typeof voucher.VCHTYPE === "string"
          ? voucher.VCHTYPE
          : voucher.VCHTYPE._ || voucher.VCHTYPE
        : null
      const date = voucher.DATE
        ? typeof voucher.DATE === "string"
          ? voucher.DATE
          : voucher.DATE._ || voucher.DATE
        : null

      if (vchType && date) {
        const entries: ParsedVoucher["entries"] = []

        // Handle ledger entries - can be array or single
        let entryList: any[] = []
        if (Array.isArray(voucher.ALLLEDGERENTRIES?.LIST)) {
          entryList = voucher.ALLLEDGERENTRIES.LIST
        } else if (voucher.ALLLEDGERENTRIES?.LIST) {
          entryList = [voucher.ALLLEDGERENTRIES.LIST]
        } else if (Array.isArray(voucher.ALLLEDGERENTRIES)) {
          entryList = voucher.ALLLEDGERENTRIES
        } else if (voucher.ALLLEDGERENTRIES) {
          entryList = [voucher.ALLLEDGERENTRIES]
        }

        for (const entry of entryList) {
          const ledgerName = entry.LEDGERNAME
            ? typeof entry.LEDGERNAME === "string"
              ? entry.LEDGERNAME
              : entry.LEDGERNAME._ || entry.LEDGERNAME
            : null
          const amountStr = entry.AMOUNT
            ? typeof entry.AMOUNT === "string"
              ? entry.AMOUNT
              : entry.AMOUNT._ || entry.AMOUNT
            : "0"

          if (ledgerName && amountStr) {
            const amount = parseTallyAmount(amountStr)
            const isDebitStr = entry.ISDEEMEDPOSITIVE
              ? typeof entry.ISDEEMEDPOSITIVE === "string"
                ? entry.ISDEEMEDPOSITIVE
                : entry.ISDEEMEDPOSITIVE._ || entry.ISDEEMEDPOSITIVE
              : "No"
            const isDebit = isDebitStr === "Yes"

            // Extract narration - check multiple fields for TDS and other entries
            let narration = entry.NARRATION
              ? typeof entry.NARRATION === "string"
                ? entry.NARRATION
                : entry.NARRATION._ || entry.NARRATION
              : undefined

            // For TDS entries, check DESCRIPTION field if narration is missing
            if (!narration && entry.DESCRIPTION) {
              narration = typeof entry.DESCRIPTION === "string"
                ? entry.DESCRIPTION
                : entry.DESCRIPTION._ || entry.DESCRIPTION
            }

            // Also check BILLALLOCATIONS for description (common in TDS entries)
            if (!narration && entry.BILLALLOCATIONS) {
              const billAlloc = Array.isArray(entry.BILLALLOCATIONS.LIST)
                ? entry.BILLALLOCATIONS.LIST[0]
                : entry.BILLALLOCATIONS.LIST
              if (billAlloc?.BILLNAME) {
                const billName = typeof billAlloc.BILLNAME === "string"
                  ? billAlloc.BILLNAME
                  : billAlloc.BILLNAME._ || billAlloc.BILLNAME
                if (billName) {
                  narration = billName
                }
              }
            }

            entries.push({
              ledgerName,
              amount,
              entryType: isDebit ? "debit" : "credit",
              narration: narration || undefined,
            })
          }
        }

        if (entries.length > 0) {
          vouchers.push({
            voucherType: voucherTypeMap[vchType] || "journal",
            date: parseTallyDate(date).toISOString(),
            voucherNumber: voucher.VOUCHERNUMBER
              ? typeof voucher.VOUCHERNUMBER === "string"
                ? voucher.VOUCHERNUMBER
                : voucher.VOUCHERNUMBER._ || voucher.VOUCHERNUMBER
              : undefined,
            reference: voucher.REFERENCE
              ? typeof voucher.REFERENCE === "string"
                ? voucher.REFERENCE
                : voucher.REFERENCE._ || voucher.REFERENCE
              : undefined,
            narration: voucher.NARRATION
              ? typeof voucher.NARRATION === "string"
                ? voucher.NARRATION
                : voucher.NARRATION._ || voucher.NARRATION
              : undefined,
            entries,
          })
        }
      }
    }
  } catch (error) {
    console.error("Error extracting vouchers:", error)
  }

  return vouchers
}

/**
 * Import groups from Tally XML
 */
export async function importGroups(companyId: string, xmlData: string): Promise<{ imported: number; errors: number }> {
  try {
    const parsed = await parseXML(xmlData)
    const groups = extractGroups(parsed)

    let imported = 0
    let errors = 0

    for (const group of groups) {
      try {
        // Find or create parent group if specified
        let parentId: string | null = null
        if (group.parent) {
          const parent = await prisma.accountGroup.findFirst({
            where: {
              companyId,
              name: group.parent,
            },
          })
          if (parent) {
            parentId = parent.id
          }
        }

        // Determine group type (simplified - you may need more logic)
        const type = "assets" // Default, should be determined from Tally structure

        // Check if group already exists
        const existing = await prisma.accountGroup.findFirst({
          where: {
            companyId,
            name: group.name,
          },
        })

        if (!existing) {
          await prisma.accountGroup.create({
            data: {
              companyId,
              name: group.name,
              code: group.code,
              type,
              parentId,
            },
          })
          imported++
        }
      } catch (error) {
        console.error(`Error importing group ${group.name}:`, error)
        errors++
      }
    }

    return { imported, errors }
  } catch (error) {
    console.error("Error importing groups:", error)
    throw error
  }
}

/**
 * Import ledgers from Tally XML
 */
export async function importLedgers(companyId: string, xmlData: string): Promise<{ imported: number; errors: number }> {
  try {
    const parsed = await parseXML(xmlData)
    const ledgers = extractLedgers(parsed)

    let imported = 0
    let errors = 0

    for (const ledger of ledgers) {
      try {
        // Find parent group
        const parentGroup = await prisma.accountGroup.findFirst({
          where: {
            companyId,
            name: ledger.parent,
          },
        })

        if (!parentGroup) {
          console.warn(`Parent group not found for ledger: ${ledger.name}`)
          errors++
          continue
        }

        // Check if account head already exists
        const existing = await prisma.accountHead.findFirst({
          where: {
            companyId,
            name: ledger.name,
          },
        })

        if (!existing) {
          await prisma.accountHead.create({
            data: {
              companyId,
              name: ledger.name,
              code: ledger.code,
              accountGroupId: parentGroup.id,
              accountType: "debit", // Default
              openingBalance: ledger.openingBalance || 0,
              openingBalanceType: ledger.openingBalanceType || "debit",
              notes: ledger.address,
            },
          })
          imported++
        }
      } catch (error) {
        console.error(`Error importing ledger ${ledger.name}:`, error)
        errors++
      }
    }

    return { imported, errors }
  } catch (error) {
    console.error("Error importing ledgers:", error)
    throw error
  }
}

/**
 * Import vouchers from Tally XML
 */
export async function importVouchers(
  companyId: string,
  createdById: string,
  xmlData: string
): Promise<{ imported: number; errors: number }> {
  try {
    const parsed = await parseXML(xmlData)
    const vouchers = extractVouchers(parsed)

    let imported = 0
    let errors = 0

    for (const voucher of vouchers) {
      try {
        // Validate entries
        if (voucher.entries.length < 2) {
          errors++
          continue
        }

        // Calculate total amount
        const totalAmount = voucher.entries.reduce((sum, entry) => sum + entry.amount, 0)

        // Find account heads for entries
        const entryData = []
        for (const entry of voucher.entries) {
          const accountHead = await prisma.accountHead.findFirst({
            where: {
              companyId,
              name: entry.ledgerName,
            },
          })

          if (!accountHead) {
            throw new Error(`Account head not found: ${entry.ledgerName}`)
          }

          entryData.push({
            accountHeadId: accountHead.id,
            entryType: entry.entryType,
            amount: entry.amount,
            narration: entry.narration || null, // Ensure narration is set (can be null for TDS entries without description)
          })
        }

        // Generate voucher number if not provided
        const voucherNumber = voucher.voucherNumber || `VCH-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

        // Create voucher
        const createdVoucher = await prisma.voucher.create({
          data: {
            companyId,
            voucherNumber,
            voucherType: voucher.voucherType,
            date: new Date(voucher.date),
            referenceNo: voucher.reference,
            narration: voucher.narration,
            totalAmount,
            createdById,
            status: "approved", // Imported vouchers are considered approved
            entries: {
              create: entryData,
            },
          },
        })

        imported++
      } catch (error) {
        console.error(`Error importing voucher:`, error)
        errors++
      }
    }

    return { imported, errors }
  } catch (error) {
    console.error("Error importing vouchers:", error)
    throw error
  }
}

/**
 * Parse Tally XML and return statistics
 */
export async function parseTallyXML(xmlData: string): Promise<{
  recordsCount: number
  totalRecords: number
  groups?: ParsedGroup[]
  ledgers?: ParsedLedger[]
  vouchers?: ParsedVoucher[]
}> {
  try {
    const parsed = await parseXML(xmlData)
    const groups = extractGroups(parsed)
    const ledgers = extractLedgers(parsed)
    const vouchers = extractVouchers(parsed)

    const totalRecords = groups.length + ledgers.length + vouchers.length

    return {
      recordsCount: totalRecords,
      totalRecords,
      groups,
      ledgers,
      vouchers,
    }
  } catch (error) {
    console.error("Error parsing Tally XML:", error)
    throw error
  }
}


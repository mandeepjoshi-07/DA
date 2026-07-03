import React from 'react'
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
  Font
} from '@react-pdf/renderer'
import type { InvoicePDFData } from '@/lib/utils/pdf-generator'

// Register fonts for better rendering
Font.register({
  family: 'Helvetica',
  src: 'https://cdnjs.cloudflare.com/ajax/libs/ink/3.1.10/fonts/Roboto/roboto-light-webfont.ttf'
})

Font.register({
  family: 'Helvetica-Bold',
  src: 'https://cdnjs.cloudflare.com/ajax/libs/ink/3.1.10/fonts/Roboto/roboto-medium-webfont.ttf'
})

// Clean, minimalist professional styles
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 40,
    fontFamily: 'Helvetica',
    fontSize: 10,
    lineHeight: 1.4,
    color: '#2c2c2c'
  },

  // Header styles - clean and minimal
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 40
  },

  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1
  },

  logo: {
    width: 50,
    height: 50,
    marginRight: 20,
    objectFit: 'contain'
  },

  invoiceTitle: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#2c2c2c',
    fontFamily: 'Times-Roman', // Serif font for elegance
    textAlign: 'center',
    flex: 1
  },

  invoiceDetails: {
    alignItems: 'flex-end',
    flex: 1
  },

  invoiceDetailRow: {
    flexDirection: 'row',
    marginBottom: 3
  },

  invoiceDetailLabel: {
    fontSize: 10,
    color: '#2c2c2c',
    fontWeight: 'normal'
  },

  invoiceDetailValue: {
    fontSize: 10,
    color: '#2c2c2c',
    fontWeight: 'normal'
  },

  statusBadge: {
    backgroundColor: '#f8f9fa',
    color: '#2c2c2c',
    padding: 4,
    borderRadius: 2,
    fontSize: 8,
    fontWeight: 'normal',
    textAlign: 'center',
    border: '1px solid #e9ecef'
  },

  // Clean company and client info
  companySection: {
    marginBottom: 30
  },

  companyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20
  },

  companyBox: {
    flex: 1,
    marginRight: 20
  },

  clientBox: {
    flex: 1
  },

  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#2c2c2c',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },

  companyName: {
    fontSize: 14,
    fontWeight: 'normal',
    color: '#2c2c2c',
    marginBottom: 8
  },

  companyInfo: {
    fontSize: 10,
    color: '#2c2c2c',
    marginBottom: 4,
    lineHeight: 1.3
  },

  // Clean table styles
  tableContainer: {
    marginBottom: 30
  },

  table: {
    width: '100%'
  },

  tableHeader: {
    flexDirection: 'row',
    paddingBottom: 10,
    borderBottom: '1px solid #e9ecef',
    marginBottom: 10
  },

  tableHeaderCell: {
    color: '#2c2c2c',
    fontSize: 10,
    fontWeight: 'bold',
    flex: 1
  },

  tableRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottom: '1px solid #f1f3f4'
  },

  tableRowEven: {
    backgroundColor: 'transparent'
  },

  tableCell: {
    fontSize: 10,
    color: '#2c2c2c',
    flex: 1
  },

  tableCellBold: {
    fontSize: 10,
    color: '#2c2c2c',
    fontWeight: 'bold',
    flex: 1
  },

  tableCellGreen: {
    fontSize: 10,
    color: '#27ae60',
    fontWeight: 'bold'
  },

  // Totals section
  totalsSection: {
    margin: 30,
    alignItems: 'flex-end'
  },

  totalsBox: {
    backgroundColor: '#f8f9fa',
    padding: 25,
    borderRadius: 8,
    border: '2px solid #2c3e50',
    minWidth: 300
  },

  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingBottom: 4
  },

  totalRowMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTop: '1px solid #e9ecef'
  },

  totalLabel: {
    fontSize: 10,
    color: '#2c2c2c',
    fontWeight: 'normal'
  },

  totalValue: {
    fontSize: 10,
    color: '#2c2c2c',
    fontWeight: 'normal'
  },

  totalValueMain: {
    fontSize: 14,
    color: '#2c2c2c',
    fontWeight: 'bold'
  },

  totalValueGreen: {
    fontSize: 10,
    color: '#27ae60',
    fontWeight: 'normal'
  },

  totalValueRed: {
    fontSize: 10,
    color: '#e74c3c',
    fontWeight: 'normal'
  },

  // Clean payment info
  paymentSection: {
    marginTop: 30,
    flexDirection: 'row',
    justifyContent: 'space-between'
  },

  paymentLeft: {
    flex: 1
  },

  paymentRight: {
    flex: 1,
    alignItems: 'flex-end'
  },

  paymentTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#2c2c2c',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },

  paymentInfo: {
    fontSize: 10,
    color: '#2c2c2c',
    marginBottom: 4,
    lineHeight: 1.3
  },

  // Clean notes section
  notesSection: {
    marginTop: 20
  },

  notesTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#2c2c2c',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },

  notesText: {
    fontSize: 10,
    color: '#2c2c2c',
    lineHeight: 1.4
  },

  // Clean footer
  footer: {
    marginTop: 40,
    paddingTop: 20,
    borderTop: '1px solid #e9ecef',
    padding: 20,
    textAlign: 'center'
  },

  footerText: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 5
  },

  footerSubtext: {
    fontSize: 10,
    opacity: 0.8
  }
})

interface ReactPDFInvoiceProps {
  invoice: InvoicePDFData
}

export const ReactPDFInvoice: React.FC<ReactPDFInvoiceProps> = ({
  invoice
}) => {
  // Standalone formatting functions for PDF generation
  const formatCurrency = (amount: number, currency: string = 'USD'): string => {
    // Ensure amount is a valid number
    const numAmount = Number(amount) || 0
    console.log('currency', currency)
    console.log('numAmount', numAmount)

    // Get currency symbol based on system settings
    const currencySymbols: { [key: string]: string } = {
      USD: '$',
      EUR: '€',
      GBP: '£',
      JPY: '¥',
      INR: '₹',
      CAD: 'C$',
      AUD: 'A$',
      CHF: 'CHF',
      CNY: '¥',
      SEK: 'kr',
      NOK: 'kr',
      DKK: 'kr',
      PLN: 'zł',
      CZK: 'Kč',
      HUF: 'Ft',
      RUB: '₽',
      BRL: 'R$',
      MXN: '$',
      ZAR: 'R',
      KRW: '₩',
      SGD: 'S$',
      HKD: 'HK$',
      NZD: 'NZ$',
      TRY: '₺',
      THB: '฿',
      MYR: 'RM',
      PHP: '₱',
      IDR: 'Rp',
      VND: '₫'
    }

    const symbol = currencySymbols[currency] || currency.toUpperCase()

    // Use Indian number formatting for INR (same as system)
    if (currency === 'INR') {
      const formattedNumber = new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
      }).format(numAmount)
      return `${symbol}${formattedNumber}`
    }

    // Format number with 2 decimal places for other currencies
    const formattedNumber = numAmount.toFixed(2)

    // Return clean currency format with symbol
    return `${symbol}${formattedNumber}`
  }

  const formatDate = (date: string): string => {
    try {
      const dt = new Date(date)
      if (isNaN(dt.getTime())) return date
      const df = invoice.dateFormat || 'DD/MM/YYYY'
      switch (df) {
        case 'MM/DD/YYYY': return dt.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })
        case 'DD/MM/YYYY': return dt.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
        case 'YYYY-MM-DD': return dt.toLocaleDateString('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' })
        case 'DD.MM.YYYY': return dt.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '.')
        case 'YYYY/MM/DD': return dt.toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/-/g, '/')
        case 'DD-MM-YYYY': return dt.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')
        case 'MM-DD-YYYY': return dt.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }).replace(/\//g, '-')
        case 'DD MMM YYYY': return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
        case 'MMMM DD, YYYY': return dt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
        default: return dt.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
      }
    } catch { return date }
  }
  const styles = StyleSheet.create({
    page: {
      padding: 40,
      fontFamily: 'Helvetica',
      fontSize: 10,
      color: '#1a1a1a'
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 20
    },
    fromSection: {
      flex: 1
    },
    sectionHeading: {
      fontSize: 9,
      color: '#555',
      textTransform: 'uppercase',
      marginBottom: 3
    },
    companyName: {
      fontSize: 11,
      fontWeight: 'bold'
    },
    companyText: {
      marginTop: 2,
      color: '#333'
    },
    invoiceInfo: {
      textAlign: 'right'
    },
    invoiceTitle: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#1a1a1a',
      textAlign: 'center',
      marginBottom: 20
    },
    invoiceNumber: {
      fontSize: 10,
      color: '#1a1a1a',
      marginTop: 3
    },
    invoiceMeta: {
      fontSize: 9,
      color: '#777'
    },
    billTo: {
      marginTop: 15,
      marginBottom: 20
    },
    clientName: {
      fontSize: 11,
      fontWeight: 'bold'
    },
    table: {
      borderTop: '1 solid #f7f7f7',
      borderBottom: '1 solid #f7f7f7',
      marginBottom: 20
    },
    tableHeader: {
      flexDirection: 'row',
      paddingVertical: 6,
      fontWeight: 'bold',
      backgroundColor: '#f7f7f7'
    },
    tableHeaderCell: {
      fontSize: 10,
      fontWeight: 'bold',
      color: '#737373',
      paddingLeft: 10,
      paddingRight: 10
    },
    tableRow: {
      flexDirection: 'row',
      paddingVertical: 6
    },
    tableCell: {
      fontSize: 10,
      color: '#000',
      paddingLeft: 10,
      paddingRight: 10
    },
    totalSection: {
      alignItems: 'flex-end',
      marginBottom: 20
    },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      width: '35%',
      borderBottom: '1 solid #cdcdcd',
      paddingBottom: 8,
      paddingTop: 8,
      paddingLeft: 10,
      paddingRight: 10
    },
    totalRowBold: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      width: '35%',
      marginTop: 6,
      paddingTop: 4,
      paddingLeft: 10,
      paddingRight: 10
    },
    totalLabel: {
      color: '#555'
    },
    totalValue: {
      color: '#333'
    },
    totalValueBold: {
      fontWeight: 'bold',
      color: '#000'
    },
    paymentSection: {
      borderTop: '1 solid #cdcdcd',
      paddingTop: 10,
      marginBottom: 30
    },
    paymentText: {
      fontSize: 10,
      color: '#333',
      marginTop: 3
    },
    footer: {
      textAlign: 'center',
      borderTop: '1 solid #cdcdcd',
      paddingTop: 10
    },
    thankYou: {
      fontSize: 11,
      fontWeight: 'bold',
      marginBottom: 3
    },
    footerText: {
      fontSize: 9,
      color: '#555'
    },
    logo: { width: 70, height: 70, objectFit: 'contain' }
  })

  

  return (
    <>
      <Document>
        <Page size='A4' style={styles.page}>
          {/* HEADER */}
          {/* Clean Header */}
          <View>
            <Text style={styles.invoiceTitle}>INVOICE</Text>
          </View>
          <View style={styles.header}>
            <View>
              {invoice.company.logoUrl && (
                <Image src={invoice.company.logoUrl} style={styles.logo} />
                // <Image
                //   src='https://img.freepik.com/free-vector/bird-colorful-gradient-design-vector_343694-2506.jpg'
                //   style={styles.logo}
                // />
              )}
            </View>
          </View>
          <View style={styles.header}>
            {/* Company Info */}
            <View style={styles.fromSection}>
              <Text style={styles.sectionHeading}>FROM</Text>
              <Text style={styles.companyName}>{invoice.company.name}</Text>
              <Text style={styles.companyText}>{invoice.company.address}</Text>
              <Text style={styles.companyText}>{invoice.company.phone}</Text>
              <Text style={styles.companyText}>{invoice.company.email}</Text>
            </View>

            {/* Invoice Details */}
            <View style={styles.invoiceInfo}>
              <Text style={styles.invoiceNumber}>#{invoice.invoiceNumber}</Text>
              <Text style={styles.invoiceMeta}>
                Issued: {formatDate(invoice.issueDate)}
              </Text>
              <Text style={styles.invoiceMeta}>
                Due: {formatDate(invoice.dueDate)}
              </Text>
            </View>
          </View>

          {/* BILL TO */}
          <View style={styles.billTo}>
            <Text style={styles.sectionHeading}>BILL TO</Text>
            <Text style={styles.clientName}>
              {invoice.project?.clientName || 'Client Name'}
            </Text>
            <Text style={styles.companyText}>
              {invoice.project?.clientEmail || 'client@email.com'}
            </Text>
          </View>

          {/* TABLE */}
          <View style={styles.table}>
            {/* Table Header */}
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { flex: 3 }]}>
                Description
              </Text>
              <Text
                style={[
                  styles.tableHeaderCell,
                  { flex: 1, textAlign: 'right' }
                ]}
              >
                Qty
              </Text>
              <Text
                style={[
                  styles.tableHeaderCell,
                  { flex: 1, textAlign: 'right' }
                ]}
              >
                Unit
              </Text>
              <Text
                style={[
                  styles.tableHeaderCell,
                  { flex: 1, textAlign: 'right' }
                ]}
              >
                Total
              </Text>
            </View>

            {/* Table Rows */}
            {invoice.items.map((item, i) => (
              <View style={styles.tableRow} key={i}>
                <Text style={[styles.tableCell, { flex: 3 }]}>
                  {item.description}
                </Text>
                <Text
                  style={[styles.tableCell, { flex: 1, textAlign: 'right' }]}
                >
                  {item.quantity}
                </Text>
                <Text
                  style={[styles.tableCell, { flex: 1, textAlign: 'right' }]}
                >
                  {formatCurrency(item.unitPrice, invoice.company.currency)}
                </Text>
                <Text
                  style={[styles.tableCell, { flex: 1, textAlign: 'right' }]}
                >
                  {formatCurrency(item.total, invoice.company.currency)}
                </Text>
              </View>
            ))}
          </View>

          {/* TOTALS */}
          <View style={styles.totalSection}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal:</Text>
              <Text
                style={{
                  ...styles.totalValue,
                  position: 'relative',
                  top: 1
                }}
              >
                {formatCurrency(invoice.subtotal, invoice.company.currency)}
              </Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Tax (0%):</Text>
              <Text style={styles.totalValue}>
                {formatCurrency(0, invoice.company.currency)}
              </Text>
            </View>
            <View style={styles.totalRowBold}>
              <Text style={styles.totalLabel}>Total:</Text>
              <Text style={styles.totalValueBold}>
                {formatCurrency(invoice.total, invoice.company.currency)}
              </Text>
            </View>
          </View>

          {/* PAYMENT INFO */}
          <View style={styles.paymentSection}>
            <Text style={styles.sectionHeading}>Payment Information</Text>
            <Text style={styles.paymentText}>Bank Name</Text>
            <Text style={styles.paymentText}>
              Account Name: {invoice.company.name}
            </Text>
            <Text style={styles.paymentText}>Account No.: 123-456-7890</Text>
            <Text style={styles.paymentText}>
              Due by: {formatDate(invoice.dueDate)}
            </Text>
          </View>

          {/* FOOTER */}
          <View style={styles.footer}>
            <Text style={styles.thankYou}>Thank you for your business!</Text>
            <Text style={styles.footerText}>
              {invoice.company.name} | {invoice.company.email}
            </Text>
          </View>
        </Page>
      </Document>
    </>
  )
}

import { readFile } from 'fs/promises'
import { join } from 'path'
import { formatDateServer } from './server-date-format'

export interface InvoiceCompanyInfo {
  name?: string | null
  address?: string | null
  phone?: string | null
  email?: string | null
  logoUrl?: string | null
}

export interface InvoiceBillToInfo {
  name?: string | null
  email?: string | null
  id?: string | null
}

export interface InvoiceItemRow {
  description: string
  quantity: number
  unitAmount: number
  totalAmount: number
  currency?: string
}

export interface InvoiceHTMLPayload {
  title: string
  invoiceNumber: string
  issuedDate: Date
  dueDate: Date
  company?: InvoiceCompanyInfo
  billTo?: InvoiceBillToInfo
  items: InvoiceItemRow[]
  subtotalAmount: number
  taxAmount?: number
  totalAmount: number
  currency?: string
  dateFormat?: string
}

const toLogoBase64 = async (
  logoUrl?: string | null
): Promise<string | null> => {
  if (!logoUrl) return null
  try {
    const relative = logoUrl.startsWith('/') ? logoUrl.substring(1) : logoUrl
    const fullPath = join(process.cwd(), 'public', relative)
    const buf = await readFile(fullPath)
    const ext = (relative.split('.').pop() || 'png').toLowerCase()
    return `data:image/${ext};base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

const formatCurrency = (amount: number, currency?: string) => {
  const cur = (currency || 'USD').toUpperCase()
  const symbol =
    cur === 'INR'
      ? '₹'
      : cur === 'USD'
      ? '$'
      : cur === 'EUR'
      ? '€'
      : cur === 'GBP'
      ? '£'
      : ''
  return `${symbol}${Number(amount || 0).toFixed(2)}`
}

export async function buildInvoiceHTML (
  payload: InvoiceHTMLPayload
): Promise<string> {
  const logoBase64 = await toLogoBase64(payload.company?.logoUrl || undefined)
  const _dateFormat = payload.dateFormat || 'DD/MM/YYYY'
  const formatDate = (d: Date) => formatDateServer(d.toISOString(), _dateFormat)
  const currency = payload.currency || payload.items[0]?.currency || 'USD'

  const itemRows = payload.items
    .map(
      i => `
    <tr style="border-bottom:1px solid #f5f5f5;">
      <td>${i.description}</td>
      <td class=\"right\">${i.quantity}</td>
      <td class=\"right\">${formatCurrency(i.unitAmount, currency)}</td>
      <td class=\"right\">${formatCurrency(i.totalAmount, currency)}</td>
    </tr>
  `
    )
    .join('')

  const taxRow =
    payload.taxAmount && payload.taxAmount > 0
      ? `<tr><td>Tax</td><td class=\"right\">${formatCurrency(
          payload.taxAmount,
          currency
        )}</td></tr>`
      : ''

  return `<!DOCTYPE html>
  <html lang="en"><head><meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>${payload.title}</title>
  <style>
  body { font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,Helvetica,Arial,sans-serif;  color:#1a1a1a; }
  .wrapper { max-width:800px; margin:0 auto; background:#fff; padding:30px; }
  .row { display:flex; justify-content:space-between; align-items:flex-start; }
  .muted { color:#666; }
  .heading { font-size:36px; font-weight:300; text-align:center; font-family: 'Times New Roman', serif;width:100%; margin-bottom:10px; }
  .divider { border-bottom:1px solid #e5e5e5; margin:20px 0; }
  table { width:100%; border-collapse:collapse; }
  th { text-align:left; ; padding:10px; font-size:14px; }
  td {  padding:10px; font-size:14px; }
  td.right, th.right { text-align:right; }
  .totals td {  }
  .totals .total td { border-top:1px solid #f5f5f5; font-weight:600; font-size:16px; }
  .logo { max-height:80px; max-width:100px; }
  .footer { text-align:center; margin-top:30px; color:#666; }
  </style></head>
  <body><div class="wrapper">
    <div style="margin-bottom:10px;">
     <div class="heading">INVOICE</div>
      <div style="width:100%;">${
        logoBase64 ? `<img class="logo" src="${logoBase64}" alt="logo"/>` : ``
      }</div>
        </div>
    <div class="row">
      <div>
        <div class="muted" style="text-transform:uppercase; font-size:12px;margin-bottom:5px;">From</div>
        <div style="color:#000;margin-bottom:5px;">${payload.company?.name || 'Company'}</div>
        ${
          payload.company?.address
            ? `<div class="muted" style="margin-bottom:5px;">${payload.company.address}</div>`
            : ''
        }
        ${
          payload.company?.phone
            ? `<div class="muted" style="margin-bottom:5px;">${payload.company.phone}</div>`
            : ''
        }
        ${
          payload.company?.email
            ? `<div style="color:#003393; margin-bottom:5px;">${payload.company.email}</div>`
            : ''
        }
      </div>
      <div style="text-align:right;">
        <div class="muted" style="margin-bottom:5px;">Invoice No.</div>
        <div style="color:#000; margin-bottom:10px;">${payload.invoiceNumber}</div>
        <div class="muted" style="margin-bottom:5px;">Invoice Date</div>
        <div style="color:#000; margin-bottom:10px;">${formatDate(payload.issuedDate)}</div>
      </div>
    </div>
    <div style="margin:30px 0;" >
      <div class="muted" style="text-transform:uppercase; font-size:12px;margin-bottom:5px;">Bill To</div>
      ${
        payload.billTo?.name
          ? `<div class="muted" style="margin-bottom:5px;">${payload.billTo.name}</div>`
          : ''
      }
      ${
        payload.billTo?.email
          ? `<div style="color:#003393; margin-bottom:5px;">${payload.billTo.email}</div>`
          : ''
      }
      ${
        payload.billTo?.id
          ? `<div style="color:#000; margin-bottom:5px;">${payload.billTo.id}</div>`
          : ''
      }
    </div>
    <table>
      <thead>
      <tr style="background-color:#f5f5f5;">
        <th>Item</th>
        <th class="right">Quantity</th>
        <th class="right">Unit Price</th>
        <th class="right">Total</th>
      </tr></thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div style="display:flex; justify-content:flex-end; margin-top:20px;">
      <table class="totals" style="width:260px;">
        <tr><td>Subtotal</td><td class="right">${formatCurrency(
          payload.subtotalAmount,
          currency
        )}</td></tr>
        ${taxRow}
        <tr class="total"><td>Total</td><td class="right">${formatCurrency(
          payload.totalAmount,
          currency
        )}</td></tr>
      </table>
    </div>
    <div class="footer">Thank you for your business!</div>
  </div></body></html>`
}

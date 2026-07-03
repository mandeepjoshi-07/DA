"use client"

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { CheckCircle2, FileText, Package } from "lucide-react"
import { usePreferences } from "@/lib/contexts/preferences-context"

export interface ServiceReportData {
  visit: {
    visitNo: number
    completedAt: string | null
    timeTaken: number | null
    notes: string | null
    parts: { name: string; qty: number; price: number }[] | null
    beforeImages: { url: string; filename: string; originalName: string }[] | null
    afterImages: { url: string; filename: string; originalName: string }[] | null
  }
  label: string        // e.g. "S5"
  clientName: string
  contract: {
    paidConfig: any
  } | null
}

interface Props {
  report: ServiceReportData | null
  onClose: () => void
  taxConfig?: { taxRateDefault?: number; taxType?: string; taxCountry?: string } | null
}

function fmtCurrency(amount: number, currency?: string | null) {
  const curr = currency || "INR"
  try {
    return new Intl.NumberFormat(curr === "INR" ? "en-IN" : "en-US", {
      style: "currency", currency: curr, minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `₹${amount.toLocaleString()}`
  }
}

export function ServiceReportDialog({ report, onClose, taxConfig }: Props) {
  const { formatDate } = usePreferences()
  const fmt = (d: string | null | undefined) => !d ? "—" : formatDate(d)
  if (!report) return null

  const pc           = report.contract?.paidConfig as any
  const currency     = pc?.invoiceCurrency || null
  const isINR        = !currency || currency === "INR"
  const isIndiaTax   = isINR && ["india", "in"].includes((taxConfig?.taxCountry || "").trim().toLowerCase())
  const GST_RATE     = isIndiaTax ? (taxConfig?.taxRateDefault || 0) / 100 : 0
  const isPaid       = pc?.serviceType === "paid"
  const serviceCost  = isPaid && pc?.cost != null ? Number(pc.cost) : 0
  const partsSubtotal = (report.visit.parts || []).reduce((s, p) => s + (p.qty || 0) * (p.price || 0), 0)
  const partsGst     = isIndiaTax && partsSubtotal > 0 ? partsSubtotal * GST_RATE : 0
  const partsTotal   = partsSubtotal + partsGst
  const grandTotal   = serviceCost + partsTotal

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg flex flex-col max-h-[90vh]" onOpenAutoFocus={e => e.preventDefault()}>
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileText className="h-5 w-5 text-teal-600" />
            Service Report — {report.label} · {report.clientName}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-1">

          {/* Completed banner */}
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
            <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
            <span className="text-green-700 font-semibold text-sm">
              Completed on {fmt(report.visit.completedAt)}
              {report.visit.timeTaken ? ` · ${report.visit.timeTaken}h taken` : ""}
            </span>
          </div>

          {/* Work done */}
          {report.visit.notes && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Work Done</p>
              <p className="text-sm text-foreground leading-relaxed bg-muted/30 rounded-lg px-3 py-2">
                {report.visit.notes}
              </p>
            </div>
          )}

          {/* Parts table */}
          {(report.visit.parts || []).length > 0 && (
            <div>
              <p className="text-sm font-semibold text-amber-700 flex items-center gap-1.5 mb-2">
                <Package className="h-4 w-4" /> Parts / Items Used
              </p>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Item</th>
                      <th className="px-3 py-2 text-center text-xs font-semibold text-muted-foreground w-16">Qty</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground w-24">Price</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-muted-foreground w-24">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.visit.parts || []).map((p, i) => (
                      <tr key={i} className="border-t">
                        <td className="px-3 py-2 font-medium">{p.name}</td>
                        <td className="px-3 py-2 text-center text-muted-foreground">{p.qty}</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{fmtCurrency(Number(p.price), currency)}</td>
                        <td className="px-3 py-2 text-right font-medium">{fmtCurrency(p.qty * p.price, currency)}</td>
                      </tr>
                    ))}
                    <tr className="border-t bg-muted/20">
                      <td colSpan={3} className="px-3 py-2 text-right font-semibold text-sm">Parts Subtotal</td>
                      <td className="px-3 py-2 text-right font-bold">{fmtCurrency(partsSubtotal, currency)}</td>
                    </tr>
                    {isIndiaTax && partsGst > 0 && (
                      <tr className="bg-muted/10">
                        <td colSpan={3} className="px-3 py-2 text-right text-sm text-muted-foreground">{taxConfig?.taxType || "GST"} ({taxConfig?.taxRateDefault || 0}%)</td>
                        <td className="px-3 py-2 text-right text-muted-foreground">{fmtCurrency(partsGst, currency)}</td>
                      </tr>
                    )}
                    {isIndiaTax && partsGst > 0 && (
                      <tr className="border-t bg-amber-50/50">
                        <td colSpan={3} className="px-3 py-2 text-right font-semibold text-sm">Parts Total (incl. {taxConfig?.taxType || "GST"})</td>
                        <td className="px-3 py-2 text-right font-bold text-amber-700">{fmtCurrency(partsTotal, currency)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Grand total */}
          {grandTotal > 0 && (
            <div className="rounded-lg bg-teal-50 border border-teal-200 px-4 py-3 space-y-1.5">
              {isPaid && serviceCost > 0 && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Service Cost</span>
                  <span>{fmtCurrency(serviceCost, currency)}</span>
                </div>
              )}
              {partsTotal > 0 && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Parts / Billing {isIndiaTax && GST_RATE > 0 ? `(incl. ${taxConfig?.taxType || "GST"})` : ""}</span>
                  <span>{fmtCurrency(partsTotal, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-teal-700 border-t border-teal-200 pt-1.5">
                <span>Grand Total</span>
                <span>{fmtCurrency(grandTotal, currency)}</span>
              </div>
            </div>
          )}

          {/* Before / After photos */}
          {(["before", "after"] as const).map(imgType => {
            const imgs = imgType === "before"
              ? (report.visit.beforeImages || [])
              : (report.visit.afterImages || [])
            const label     = imgType === "before" ? "Before Service Photos" : "After Service Photos"
            const dotColor  = imgType === "before" ? "bg-blue-500" : "bg-emerald-500"
            const titleColor = imgType === "before" ? "text-blue-600" : "text-emerald-600"
            return (
              <div key={imgType}>
                <p className={`text-sm font-semibold flex items-center gap-2 mb-2 ${titleColor}`}>
                  <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
                  {label} <span className="text-xs font-normal text-muted-foreground">({imgs.length})</span>
                </p>
                <div className="border-b pb-3">
                  {imgs.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic text-center py-2">
                      No {imgType} photos uploaded
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {imgs.map((img, i) => (
                        <div key={i} className="w-28 h-28 rounded-lg overflow-hidden border shrink-0">
                          <img
                            src={img.url}
                            alt={img.originalName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <DialogFooter className="shrink-0 pt-2 border-t">
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

  )
}

"use client"

import { useState, useEffect } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { computeMachineStatus, computeNextBillingDate } from "@/lib/maintenance-flow/machine-status"
import { usePreferences } from "@/lib/contexts/preferences-context"
import { MachineStatusBadge } from "./machine-status-badge"
import { AssignModal } from "./assign-modal"
import api from "@/lib/axios"
import { toast } from "sonner"

interface MachineDetailDrawerProps {
  contractId: string | null
  onClose: () => void
}

export function MachineDetailDrawer({ contractId, onClose }: MachineDetailDrawerProps) {
  const { formatDate } = usePreferences()
  const fmt = (d: string | Date | null | undefined) => !d ? "—" : formatDate(d)
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [showAssign, setShowAssign] = useState(false)

  useEffect(() => {
    if (!contractId) { setData(null); return }
    setLoading(true)
    api.get(`/api/maintenance-flow/contracts/${contractId}`)
      .then((r) => setData(r.data.data))
      .catch(() => toast.error("Failed to load machine details"))
      .finally(() => setLoading(false))
  }, [contractId])

  function reload() {
    if (!contractId) return
    api.get(`/api/maintenance-flow/contracts/${contractId}`).then((r) => setData(r.data.data)).catch(() => {})
  }

  const statusResult = data ? computeMachineStatus({
    installationDate: new Date(data.installationDate),
    warrantyEndDate: data.warrantyEndDate ? new Date(data.warrantyEndDate) : null,
    freeMonths: data.freeMonths,
    freeServiceCount: data.freeServiceCount,
    alertDays: data.alertDays,
    paidConfig: data.paidConfig,
    status: data.status,
    serviceEntriesCount: data.serviceEntries?.length ?? 0,
  }) : null

  const contractLabel = data ? `${data.machineNo} — ${data.machineName}` : ""

  return (
    <>
      <Sheet open={!!contractId} onOpenChange={(o) => !o && onClose()}>
        <SheetContent className="w-full sm:max-w-2xl flex flex-col overflow-hidden p-0">
          <SheetHeader className="shrink-0 px-6 pt-6 pb-4 border-b">
            <div className="flex items-center justify-between gap-4 pr-6">
              <SheetTitle className="text-lg">{data ? contractLabel : "Loading..."}</SheetTitle>
              {statusResult && (
                <MachineStatusBadge
                  status={statusResult.label}
                  displayLabel={statusResult.displayLabel}
                  color={statusResult.color}
                  bgColor={statusResult.bgColor}
                />
              )}
            </div>
            {data && (
              <p className="text-sm text-muted-foreground">{data.clientName} {data.location ? `· ${data.location}` : ""}</p>
            )}
          </SheetHeader>

          {loading && <div className="flex-1 flex items-center justify-center text-muted-foreground">Loading...</div>}

          {data && (
            <div className="flex-1 overflow-y-auto no-scrollbar">
              {/* Quick stats */}
              <div className="grid grid-cols-2 gap-4 px-6 py-4 border-b bg-muted/30">
                <div className="text-center">
                  <p className="text-2xl font-bold">{statusResult?.servicesRemaining ?? 0}</p>
                  <p className="text-xs text-muted-foreground">Free Visits Left</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{data.assignments?.length ?? 0}</p>
                  <p className="text-xs text-muted-foreground">Assignments</p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex gap-2 px-6 py-3 border-b">
                <Button size="sm" variant="outline" onClick={() => setShowAssign(true)}>Assign Technician</Button>
              </div>

              <Tabs defaultValue="info" className="px-6 pt-4">
                <TabsList className="mb-4">
                  <TabsTrigger value="info">Details</TabsTrigger>
                  <TabsTrigger value="assignments">Assignments ({data.assignments?.length ?? 0})</TabsTrigger>
                </TabsList>

                <TabsContent value="info">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm pb-4">
                    {[
                      ["Machine No", data.machineNo],
                      ["Machine Name", data.machineName],
                      ["Type", data.machineType || "—"],
                      ["Serial No", data.serialNumber || "—"],
                      ["Source", data.source || "—"],
                      ["Project", data.projectName || "—"],
                      ["Client", data.clientName],
                      ["Phone", data.clientPhone || "—"],
                      ["Email", data.clientEmail || "—"],
                      ["Location", data.location || "—"],
                      ["Installation Date", fmt(data.installationDate)],
                      ["Warranty End", fmt(data.warrantyEndDate)],
                      ["Free Service Months", `${data.freeMonths} months`],
                      ["Free Service Visits", `${data.freeServiceCount} visits`],
                      ["Free Period Expiry", statusResult ? fmt(statusResult.freeExpiry) : "—"],
                      ["Days Until Expiry", statusResult ? (statusResult.daysUntilFreeExpiry > 0 ? `${statusResult.daysUntilFreeExpiry} days` : "Expired") : "—"],
                    ].map(([label, value]) => (
                      <div key={label as string}>
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>

                  {/* Paid Contract Info */}
                  {data.paidConfig?.startDate && (() => {
                    const nextBilling = computeNextBillingDate(data.paidConfig)
                    const daysUntil = nextBilling ? Math.ceil((nextBilling.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null
                    const isOverdue = daysUntil !== null && daysUntil < 0
                    const isDueSoon = daysUntil !== null && daysUntil >= 0 && daysUntil <= 7
                    return (
                      <div className={`mt-2 rounded-lg border p-3 text-sm ${isOverdue ? "border-red-200 bg-red-50" : isDueSoon ? "border-yellow-200 bg-yellow-50" : "border-purple-200 bg-purple-50"}`}>
                        <p className="font-semibold text-purple-700 mb-2">Paid Contract</p>
                        <div className="grid grid-cols-2 gap-2">
                          <div><span className="text-muted-foreground">Template</span><p className="font-medium">{data.paidConfig.templateName || "Custom"}</p></div>
                          <div><span className="text-muted-foreground">Price</span><p className="font-medium">₹{Number(data.paidConfig.price || 0).toLocaleString("en-IN")} / {data.paidConfig.billingCycle}</p></div>
                          <div><span className="text-muted-foreground">Started</span><p className="font-medium">{fmt(data.paidConfig.startDate)}</p></div>
                          {nextBilling && (
                            <div>
                              <span className="text-muted-foreground">Next Billing</span>
                              <p className={`font-medium ${isOverdue ? "text-red-600" : isDueSoon ? "text-yellow-700" : ""}`}>
                                {fmt(nextBilling)}
                                {isOverdue && <span className="ml-1 text-xs text-red-500">(Overdue)</span>}
                                {isDueSoon && !isOverdue && <span className="ml-1 text-xs text-yellow-600">({daysUntil}d)</span>}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })()}
                </TabsContent>

                <TabsContent value="assignments">
                  <div className="space-y-3">
                    {data.assignments?.length === 0 && <p className="text-sm text-muted-foreground">No assignments yet.</p>}
                    {data.assignments?.map((a: any) => (
                      <div key={a.id} className="border rounded-lg p-3 text-sm">
                        <div className="flex justify-between items-start">
                          <span className="font-medium">{fmt(a.scheduledDate)}</span>
                          <Badge variant={a.status === "done" ? "default" : "outline"}>{a.status}</Badge>
                        </div>
                        <p className="text-muted-foreground mt-1">Tech: {a.technician?.firstName} {a.technician?.lastName}</p>
                        {a.purpose && <p className="mt-1">{a.purpose}</p>}
                      </div>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <AssignModal
        open={showAssign}
        onOpenChange={setShowAssign}
        onCreated={reload}
        preselectedContractId={contractId || undefined}
        preselectedContractLabel={contractLabel}
      />
    </>
  )
}

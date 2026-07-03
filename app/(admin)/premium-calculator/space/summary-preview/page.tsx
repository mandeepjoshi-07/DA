'use client'

import { useEffect, useState, Suspense } from 'react'
import { useFormatting } from '@/lib/hooks/use-formatting'
import { useSearchParams, useRouter } from 'next/navigation'
import { ScrollableTable } from "@/components/ui/scrollable-table"

interface SummaryRow {
  sno: number; floor: string; space: string; area: number; height: number; occupancy: number
  summerTR: number; monsoonTR: number; winterTR: number
  summerBTU: number; monsoonBTU: number; winterBTU: number
  summerCFM: number; monsoonCFM: number; winterCFM: number
  freshAir: number; proposedUnit: string
  selTR: number; selCFM: number; selHP: number
  totTR: number; totCFM: number; totHP: number
  iduHP: number; oduHP: number
}

function buildHeaders(isSI: boolean) {
  return [
    'S.NO','FLOOR','CONDITION SPACE',
    isSI ? 'AREA (sqm)' : 'AREA (Sqft)',
    isSI ? 'HEIGHT (m)' : 'HEIGHT (ft)',
    'OCCUPANCY (Nos)',
    'SUMMER LOAD (TR)','MONSOON LOAD (TR)','WINTER LOAD (TR)',
    'SUMMER HEAT (BTU)','MONSOON HEAT (BTU)','WINTER HEAT (BTU)',
    'SUMMER DEHU CFM','MONSOON DEHU CFM','WINTER DEHU CFM',
    'FRESH AIR (CFM)','PROPOSED UNIT',
    'SEL TR','SEL CFM','SEL HP','TOT TR','TOT CFM','TOT HP','IDU HP','ODU HP',
  ]
}

function sum(rows: SummaryRow[], key: keyof SummaryRow) {
  return rows.reduce((a, r) => a + Number(r[key] ?? 0), 0)
}

function PreviewContent() {
  const { formatDate } = useFormatting()
  const searchParams = useSearchParams()
  const router = useRouter()
  const projectId = searchParams.get('projectId')
  const [rows, setRows] = useState<SummaryRow[]>([])
  const [project, setProject] = useState<{ name: string; clientName: string } | null>(null)
  const [unitSystem, setUnitSystem] = useState<string>('Imperial')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!projectId) { setError('No project ID provided'); setLoading(false); return }
    fetch(`/api/projects/${projectId}/hvac/exportSummary?preview=1`)
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          setRows(d.data.rows)
          setProject(d.data.project)
          setUnitSystem(d.data.unitSystem || 'Imperial')
        } else setError(d.error || 'Failed to load')
      })
      .catch(() => setError('Failed to load summary'))
      .finally(() => setLoading(false))
  }, [projectId])

  if (loading) return <div className="flex items-center justify-center h-screen text-gray-500 dark:text-muted-foreground">Loading preview...</div>
  if (error)   return <div className="flex items-center justify-center h-screen text-red-500">{error}</div>

  const isSI = unitSystem === 'SI'
  const HEADERS = buildHeaders(isSI)

  const numKeys: (keyof SummaryRow)[] = [
    'area','height','occupancy','summerTR','monsoonTR','winterTR',
    'summerBTU','monsoonBTU','winterBTU','summerCFM','monsoonCFM','winterCFM',
    'freshAir','selTR','selCFM','selHP','totTR','totCFM','totHP','iduHP','oduHP',
  ]

  return (
    <div className="p-4 bg-white dark:bg-background min-h-screen">
      {/* Back button */}
      <div className="mb-3">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-foreground bg-white dark:bg-card border border-gray-300 dark:border-border rounded-md hover:bg-gray-50 dark:hover:bg-muted/50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </button>
      </div>

      {/* Header info */}
      <div className="flex justify-between mb-1 text-sm font-semibold bg-green-50 dark:bg-green-500/10 text-gray-800 dark:text-foreground px-3 py-2 rounded">
        <span>Project: {project?.name}</span>
        <span>Client: {project?.clientName}</span>
        <span>Date: {formatDate(new Date().toISOString())}</span>
      </div>

      {/* Title bar */}
      <div className="flex mb-1">
        <div className="flex-1 bg-blue-100 dark:bg-blue-500/20 text-blue-900 dark:text-blue-300 text-center font-bold text-sm py-1 rounded-l">HEAT LOAD SUMMARY</div>
        <div className="w-48 bg-blue-200 dark:bg-blue-500/30 text-blue-900 dark:text-blue-300 text-center font-bold text-sm py-1 rounded-r">UNIT SELECTION</div>
      </div>

      <ScrollableTable>
        <table className="w-full border-collapse text-xs min-w-[900px]">
          <thead>
            <tr className="bg-blue-600 text-white">
              {HEADERS.map(h => (
                <th key={h} className="border border-blue-400 dark:border-blue-500/50 px-1 py-2 text-center whitespace-pre-line font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={i % 2 === 1 ? 'bg-gray-50 dark:bg-muted/20' : 'bg-white dark:bg-transparent'}>
                {[r.sno,r.floor,r.space,r.area,r.height,r.occupancy,
                  r.summerTR,r.monsoonTR,r.winterTR,
                  r.summerBTU,r.monsoonBTU,r.winterBTU,
                  r.summerCFM,r.monsoonCFM,r.winterCFM,
                  r.freshAir,r.proposedUnit,
                  r.selTR,r.selCFM,r.selHP,r.totTR,r.totCFM,r.totHP,r.iduHP,r.oduHP
                ].map((v, ci) => (
                  <td key={ci} className="border border-gray-300 dark:border-border px-1 py-1 text-center text-foreground">{v || ''}</td>
                ))}
              </tr>
            ))}
            {/* Totals */}
            <tr className="bg-yellow-50 dark:bg-yellow-500/10 font-bold">
              <td className="border border-gray-300 dark:border-border px-1 py-1 text-center text-foreground"></td>
              <td className="border border-gray-300 dark:border-border px-1 py-1 text-center text-foreground"></td>
              <td className="border border-gray-300 dark:border-border px-1 py-1 text-center text-foreground">TOTAL</td>
              {numKeys.map(k => (
                <td key={k} className="border border-gray-300 dark:border-border px-1 py-1 text-center text-foreground">
                  {['area','summerTR','monsoonTR','winterTR','selTR','totTR','selHP','totHP','iduHP','oduHP'].includes(k)
                    ? sum(rows, k).toFixed(2)
                    : Math.round(sum(rows, k))}
                </td>
              ))}
              <td className="border border-gray-300 dark:border-border px-1 py-1"></td>
            </tr>
          </tbody>
        </table>
      </ScrollableTable>
      <div className="mt-2 text-xs font-semibold bg-green-50 dark:bg-green-500/10 text-gray-800 dark:text-foreground px-3 py-1 rounded">Total Spaces: {rows.length}</div>
    </div>
  )
}

export default function SummaryPreviewPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen text-muted-foreground">Loading...</div>}>
      <PreviewContent />
    </Suspense>
  )
}

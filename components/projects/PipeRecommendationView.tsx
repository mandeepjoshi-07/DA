'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Save, Settings2, CheckCircle2, Loader2, Layers, Eye } from 'lucide-react';
import {
  PipeEntry,
  PipeStageData,
  PIPE_SIZES,
  getPipeSizeFromFlow,
  CLOSED_THRESHOLDS,
  TFA_THRESHOLDS,
  OPEN_THRESHOLDS,
  ThresholdMapping,
} from '@/lib/utils/pipe-calculation-utils';

type SystemKey = 'closed' | 'tfa' | 'open';

const SYSTEMS: { key: SystemKey; label: string; multiplier: number; mapping: ThresholdMapping; isTFA: boolean }[] = [
  { key: 'closed', label: 'PIPE SELECTION PROGRAM FOR CLOSED SYSTEM', multiplier: 2.44, mapping: CLOSED_THRESHOLDS, isTFA: false },
  { key: 'tfa',    label: 'PIPE SELECTION FOR TFA (Delhi)',            multiplier: 2.40, mapping: TFA_THRESHOLDS,    isTFA: true  },
  { key: 'open',   label: 'PIPE SELECTION FOR OPEN SYSTEM',           multiplier: 4.00, mapping: OPEN_THRESHOLDS,   isTFA: false },
];

interface SpaceOption { id: string; name: string; tr: number; cfm: number }

interface PipeRecommendationViewProps {
  hvacSummary: any;
  projectId: string;
  stageId?: string;
  savedData?: any;
  isLoading?: boolean;
}

function buildSpaces(hvacSummary: any): SpaceOption[] {
  if (!hvacSummary) return [];
  const spaces: SpaceOption[] = [];
  if (Array.isArray(hvacSummary)) {
    hvacSummary.forEach((calc: any, idx: number) => {
      const out       = calc.spaceOutput?.space_output || calc.spaceOutput;
      const summerTr  = out?.mainCalculationResult?.TR ?? 0;
      const monsoonTr = out?.monsoonCal?.TR ?? out?.monsoonCal?.TRmonsoon ?? 0;
      const winterTr  = out?.winterCal?.TR ?? 0;
      const tr        = Math.max(summerTr, monsoonTr, winterTr);
      const cfm       = out?.mainCalculationResult?.totalCFM ?? out?.mainCalculationResult?.cfmLResult ?? out?.mainCalculationResult?.cfmAcph ?? 0;
      if (tr > 0) spaces.push({ id: calc.id || `space-${idx}`, name: calc.spaceName || `Space ${idx + 1}`, tr: Number(tr.toFixed(2)), cfm: Number(cfm.toFixed(2)) });
    });
  } else if (hvacSummary?.overallResults) {
    const summerTr  = hvacSummary.overallResults.summer?.totalCoolingLoad  ?? 0;
    const monsoonTr = hvacSummary.overallResults.monsoon?.totalCoolingLoad ?? 0;
    const winterTr  = hvacSummary.overallResults.winter?.totalCoolingLoad  ?? 0;
    const tr        = Math.max(summerTr, monsoonTr, winterTr);
    if (tr > 0) spaces.push({ id: 'project-overall', name: 'Project Overall', tr: Number(tr.toFixed(2)), cfm: 0 });
  }
  return spaces;
}

function seedEntries(spaces: SpaceOption[]): PipeEntry[] {
  if (!spaces.length) return [];
  return spaces.map(s => ({ id: `seed-${s.id}`, spaceId: s.id, spaceName: s.name, tr: s.tr, cfm: s.cfm, qtyInRm: 0 }));
}

export function PipeRecommendationView({ hvacSummary, projectId, stageId, savedData, isLoading }: PipeRecommendationViewProps) {
  const availableSpaces = useMemo(() => buildSpaces(hvacSummary), [hvacSummary]);

  const [closedSystem,      setClosedSystem]      = useState<PipeEntry[]>(savedData?.closedSystem?.length ? savedData.closedSystem : seedEntries(availableSpaces));
  const [tfaSystem,         setTfaSystem]         = useState<PipeEntry[]>(savedData?.tfaSystem?.length   ? savedData.tfaSystem   : seedEntries(availableSpaces));
  const [openSystem,        setOpenSystem]        = useState<PipeEntry[]>(savedData?.openSystem?.length  ? savedData.openSystem  : seedEntries(availableSpaces));
  const [wastagePercentage, setWastagePercentage] = useState<number>(savedData?.wastagePercentage ?? 10);
  const [activeSystem,      setActiveSystem]      = useState<SystemKey>('closed');
  const [isPreviewOpen,     setIsPreviewOpen]     = useState(false);
  const [isSaving,          setIsSaving]          = useState(false);
  const [isDownloading,     setIsDownloading]     = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Re-seed entries when hvacSummary loads asynchronously after mount (e.g. navigating back from another stage)
  const seededRef = useRef(false);
  useEffect(() => {
    if (availableSpaces.length > 0 && !seededRef.current) {
      seededRef.current = true;
      if (!savedData?.closedSystem?.length) setClosedSystem(seedEntries(availableSpaces));
      if (!savedData?.tfaSystem?.length)    setTfaSystem(seedEntries(availableSpaces));
      if (!savedData?.openSystem?.length)   setOpenSystem(seedEntries(availableSpaces));
    }
  }, [availableSpaces]);

  // Skip the initial mount so the button starts disabled
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    setHasUnsavedChanges(true);
  }, [closedSystem, tfaSystem, openSystem, wastagePercentage]);

  const currentData: PipeStageData = { closedSystem, tfaSystem, openSystem, wastagePercentage };

  function getters(key: SystemKey): [PipeEntry[], React.Dispatch<React.SetStateAction<PipeEntry[]>>] {
    if (key === 'closed') return [closedSystem, setClosedSystem];
    if (key === 'tfa')    return [tfaSystem,    setTfaSystem];
    return [openSystem, setOpenSystem];
  }

  const updateRow = (key: SystemKey, id: string, field: keyof PipeEntry, value: number | string) => {
    const [, setter] = getters(key);
    setter(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const handleSave = async () => {
    if (!stageId) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/workflow/stages/${stageId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliverables: [JSON.stringify(currentData)] }),
      });
      if (res.ok) setHasUnsavedChanges(false);
    } catch (e) {
      console.error('Failed to save', e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const { PipeExcelExportService } = await import('@/lib/services/pipe-excel-export-service');
      const blob = await PipeExcelExportService.generateSingleSystemExcel(currentData, activeSystem);
      const systemLabel = activeSystem === 'closed' ? 'Closed_System' : activeSystem === 'tfa' ? 'TFA_System' : 'Open_System';
      const url = URL.createObjectURL(blob);
      const a   = document.createElement('a');
      a.href     = url;
      a.download = `Pipe_Recommendation_${systemLabel}.xlsx`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (e) {
      console.error('Download failed', e);
    } finally {
      setIsDownloading(false);
    }
  };

  // --------------------------
  // Grid — clean card layout
  // --------------------------
  const renderGrid = () => {
    const sys = SYSTEMS.find(s => s.key === activeSystem)!;
    const [entries] = getters(activeSystem);
    let progressiveTr = 0;

    return (
      <Card className="border border-slate-200 dark:border-border shadow-sm rounded-xl overflow-hidden">
        {/* System header */}
        <CardHeader className="py-3 px-5 bg-gradient-to-r from-slate-700 to-slate-800 rounded-t-xl">
          <CardTitle className="text-sm font-semibold text-white tracking-wide">
            {sys.label}
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground bg-slate-50 dark:bg-muted/20 m-4 rounded-lg border border-dashed dark:border-border">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              <span className="text-sm">Loading Heat Load Calculation data...</span>
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm bg-slate-50 dark:bg-muted/20 m-4 rounded-lg border border-dashed dark:border-border">
              No spaces available from Heat Load Calculation.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-border">
              {/* Column headers */}
              <div className={`grid gap-0 bg-slate-50 dark:bg-muted/30 border-b border-slate-200 dark:border-border ${sys.isTFA ? 'grid-cols-[40px_1fr_1fr_1fr_1fr_1fr]' : 'grid-cols-[40px_1fr_1fr_1fr_1fr]'}`}>
                <div className="text-center py-2.5 px-2 text-xs font-semibold text-slate-500 dark:text-muted-foreground border-r border-slate-200 dark:border-border">#</div>
                {sys.isTFA && <div className="text-center py-2.5 px-3 text-xs font-semibold text-slate-600 dark:text-muted-foreground border-r border-slate-200 dark:border-border">CFM</div>}
                <div className="text-center py-2.5 px-3 text-xs font-semibold text-slate-600 dark:text-muted-foreground border-r border-slate-200 dark:border-border">TR</div>
                <div className="text-center py-2.5 px-3 text-xs font-semibold text-slate-600 dark:text-muted-foreground border-r border-slate-200 dark:border-border">Pump GPM</div>
                <div className="text-center py-2.5 px-3 text-xs font-semibold text-slate-600 dark:text-muted-foreground border-r border-slate-200 dark:border-border">Qty (Rmt)</div>
                <div className="text-center py-2.5 px-3 text-xs font-semibold text-slate-600 dark:text-muted-foreground border-r border-slate-200 dark:border-border">Recommended Size</div>
              </div>

              {/* Data rows */}
              {entries.map((entry, idx) => {
                progressiveTr += entry.tr;
                const gpm         = progressiveTr * sys.multiplier;
                const recommended = getPipeSizeFromFlow(gpm, sys.mapping);
                const isOdd       = idx % 2 === 1;

                return (
                  <div
                    key={entry.id}
                    className={`grid gap-0 items-center transition-colors hover:bg-muted/20 ${sys.isTFA ? 'grid-cols-[40px_1fr_1fr_1fr_1fr_1fr]' : 'grid-cols-[40px_1fr_1fr_1fr_1fr]'} ${isOdd ? 'bg-slate-50/40 dark:bg-muted/10' : 'bg-white dark:bg-card'}`}
                  >
                    {/* Row number */}
                    <div className="text-center py-3 px-2 text-xs font-medium text-slate-400 dark:text-muted-foreground border-r border-slate-100 dark:border-border self-stretch flex items-center justify-center">
                      {idx + 1}
                    </div>

                    {/* CFM — TFA only */}
                    {sys.isTFA && (
                      <div className="py-2 px-2 border-r border-slate-100 dark:border-border">
                        <Input
                          type="number" step="0.1"
                          value={entry.cfm ?? ''}
                          onChange={e => updateRow(activeSystem, entry.id, 'cfm', Number(e.target.value))}
                          className="h-8 w-full text-xs text-center border-slate-200 dark:border-border bg-white dark:bg-background"
                        />
                      </div>
                    )}

                    {/* TR (editable) */}
                    <div className="py-2 px-2 border-r border-slate-100 dark:border-border">
                      <Input
                        type="number" step="0.1"
                        value={entry.tr ?? ''}
                        onChange={e => updateRow(activeSystem, entry.id, 'tr', Number(e.target.value))}
                        className="h-8 w-full text-xs text-center border-slate-200 dark:border-border bg-white dark:bg-background"
                      />
                    </div>

                    {/* Pump GPM (read-only) */}
                    <div className="text-center py-3 px-3 font-mono text-sm font-medium text-foreground border-r border-slate-100 dark:border-border self-stretch flex items-center justify-center">
                      {gpm.toFixed(2)}
                    </div>

                    {/* Qty (Rmt) — read-only display */}
                    <div className="text-center py-3 px-3 border-r border-slate-100 dark:border-border self-stretch flex items-center justify-center">
                      <span className="font-mono text-sm font-semibold text-foreground">
                        {entry.qtyInRm || 0}
                      </span>
                    </div>

                    {/* Recommended pipe size — badge */}
                    <div className="text-center py-3 px-3 border-r border-slate-100 dark:border-border self-stretch flex items-center justify-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-400 text-xs font-bold ring-1 ring-emerald-300 dark:ring-emerald-500/30 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 inline-block shrink-0" />
                        {recommended} mm
                      </span>
                    </div>

                    
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  // --------------------------
  // Summary Preview Modal (unchanged)
  // --------------------------
  const renderSummaryPreview = () => {
    if (!isPreviewOpen) return null;
    const { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } = require('@/components/ui/table');

    const totals = new Map<number, number>();
    PIPE_SIZES.forEach(s => totals.set(s, 0));

    const aggregate = (entries: PipeEntry[], multiplier: number, mapping: ThresholdMapping) => {
      let pTr = 0;
      entries.forEach(e => {
        pTr += e.tr;
        const size = getPipeSizeFromFlow(pTr * multiplier, mapping);
        totals.set(size, (totals.get(size) || 0) + e.qtyInRm);
      });
    };
    aggregate(closedSystem, 2.44, CLOSED_THRESHOLDS);
    aggregate(tfaSystem,    2.40, TFA_THRESHOLDS);
    aggregate(openSystem,   4.00, OPEN_THRESHOLDS);

    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm">
        <Card className="w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
          <CardHeader className="border-b bg-muted/30 flex-shrink-0">
            <div className="flex justify-between items-center">
              <div>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Eye className="h-5 w-5 text-indigo-500" /> Summary Preview
                </CardTitle>
              </div>
              <div className="flex items-center gap-3">
                <Label className="text-sm font-medium whitespace-nowrap">Wastage %</Label>
                <Input type="number" min="0" max="100" value={wastagePercentage} onChange={e => setWastagePercentage(Number(e.target.value))} className="h-8 w-20" />
                <Button variant="outline" onClick={() => setIsPreviewOpen(false)}>Close</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-auto p-6 bg-slate-50 dark:bg-muted/20">
            <div className="border dark:border-border bg-white dark:bg-card rounded-lg overflow-x-auto shadow-sm">
              <Table>
                <TableHeader className="bg-slate-100 dark:bg-muted/30">
                  <TableRow>
                    <TableHead className="border-r dark:border-border text-center font-bold text-slate-700 dark:text-foreground">S.NO.</TableHead>
                    <TableHead className="border-r dark:border-border font-semibold text-slate-700 dark:text-foreground">PIPE SIZE</TableHead>
                    <TableHead className="border-r dark:border-border text-center font-semibold text-orange-700 dark:text-orange-400">Wastage</TableHead>
                    <TableHead className="border-r dark:border-border text-center font-semibold text-blue-700 dark:text-blue-400">Total Qty.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PIPE_SIZES.map((size, i) => {
                    const qty     = totals.get(size) || 0;
                    const wastage = qty > 0 ? Number((qty * wastagePercentage / 100).toFixed(2)) : 0;
                    const total   = qty > 0 ? Math.ceil(qty * (1 + wastagePercentage / 100)) : 0;
                    return (
                      <TableRow key={size} className={qty > 0 ? 'bg-emerald-50/40 dark:bg-emerald-500/10' : ''}>
                        <TableCell className="border-r dark:border-border text-center text-sm">{i + 1}</TableCell>
                        <TableCell className="border-r dark:border-border font-semibold text-sm">{size} MM</TableCell>
                        <TableCell className={`border-r dark:border-border text-center font-mono text-sm ${qty > 0 ? 'text-orange-700 dark:text-orange-400' : 'text-slate-300 dark:text-muted-foreground/40'}`}>{qty > 0 ? wastage.toFixed(2) : '0.00'}</TableCell>
                        <TableCell className={`border-r dark:border-border text-center font-bold text-sm ${qty > 0 ? 'text-blue-700 dark:text-blue-400' : 'text-slate-300 dark:text-muted-foreground/40'}`}>{qty > 0 ? total.toFixed(2) : '0.00'}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  // --------------------------
  // Main render
  // --------------------------
  return (
    <div className="space-y-4">

      {/* ── Top toolbar ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50 dark:bg-card p-4 rounded-xl border border-slate-200 dark:border-border shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20">
            <Settings2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-foreground">Pipe Size Configuration</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Select a system, then save or export.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {stageId && (
            <Button
              variant="outline"
              className="gap-2"
              onClick={handleSave}
              disabled={isSaving || !hasUnsavedChanges}
            >
              {isSaving
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : hasUnsavedChanges
                  ? <Save className="h-4 w-4" />
                  : <CheckCircle2 className="h-4 w-4 text-green-500" />}
              {isSaving ? 'Saving…' : hasUnsavedChanges ? 'Save Progress' : 'Saved'}
            </Button>
          )}
          <Button variant="outline" className="gap-2 text-green-600 dark:text-green-400 border-green-600 dark:border-green-500 hover:bg-green-600 hover:text-white dark:hover:bg-green-600 dark:hover:text-white" onClick={handleDownload} disabled={isDownloading}>
            {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Export Excel
          </Button>
        </div>
      </div>

      {/* ── System Selector ── */}
      <div className="flex items-center gap-3 px-1">
        <Layers className="h-4 w-4 text-slate-400 dark:text-muted-foreground shrink-0" />
        <Label className="text-sm font-medium text-slate-600 dark:text-muted-foreground whitespace-nowrap">View System:</Label>
        <Select
          value={activeSystem}
          onValueChange={(v) => setActiveSystem(v as SystemKey)}
        >
          <SelectTrigger className="w-80 h-9 bg-white dark:bg-background border-slate-300 dark:border-border font-medium">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SYSTEMS.map(s => (
              <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ── Grid ── */}
      {renderGrid()}

      {/* ── Summary modal ── */}
      {renderSummaryPreview()}
    </div>
  );
}

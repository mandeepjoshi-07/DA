export type PipeSystemType = 'CLOSED' | 'TFA' | 'OPEN';

export interface PipeRecommendationResult {
  tr: number;
  flowRateUSGPM: number;
  recommendedPipeSizeMm: number;
}

export interface PipeEntry {
  id: string; // uuid
  spaceId?: string;
  spaceName?: string;
  tr: number;
  progressiveTr?: number;
  qtyInRm: number; // The user input for Qty in RM
  cfm?: number; // Specific to TFA
}

export interface PipeStageData {
  closedSystem: PipeEntry[];
  tfaSystem: PipeEntry[];
  openSystem: PipeEntry[];
  wastagePercentage: number;
}

export const PIPE_SIZES = [
  15, 20, 25, 32, 40, 50, 65, 80, 100, 125, 150, 200, 250, 300, 350, 400, 450, 500, 600,
] as const;

export type PipeSize = typeof PIPE_SIZES[number];

export type ThresholdMapping = { max: number; size: PipeSize }[];

export const CLOSED_THRESHOLDS: ThresholdMapping = [
  { max: 1.8, size: 15 },
  { max: 4, size: 20 },
  { max: 8, size: 25 },
  { max: 17, size: 32 },
  { max: 25, size: 40 },
  { max: 45, size: 50 },
  { max: 75, size: 65 },
  { max: 140, size: 80 },
  { max: 270, size: 100 },
  { max: 450, size: 125 },
  { max: 650, size: 150 },
  { max: 1100, size: 200 },
  { max: 1750, size: 250 },
  { max: 2600, size: 300 },
  { max: 3200, size: 350 },
  { max: 4100, size: 400 },
  { max: 5100, size: 450 },
  { max: 6500, size: 500 },
  { max: 9000, size: 600 },
];

export const TFA_THRESHOLDS: ThresholdMapping = [
  { max: 2, size: 15 },
  { max: 4.1, size: 20 },
  { max: 8, size: 25 },
  { max: 17, size: 32 },
  { max: 25, size: 40 },
  { max: 47, size: 50 },
  { max: 75, size: 65 },
  { max: 140, size: 80 },
  { max: 280, size: 100 },
  { max: 450, size: 125 },
  { max: 650, size: 150 },
  { max: 1150, size: 200 },
  { max: 1800, size: 250 },
  { max: 2700, size: 300 },
  { max: 3200, size: 350 },
  { max: 4200, size: 400 },
  { max: 5200, size: 450 },
  { max: 6700, size: 500 },
  { max: 9500, size: 600 },
];

export const OPEN_THRESHOLDS: ThresholdMapping = [
  // Open system starts directly at 20mm
  { max: 3, size: 20 },
  { max: 6, size: 25 },
  { max: 11, size: 32 },
  { max: 18, size: 40 },
  { max: 36, size: 50 },
  { max: 65, size: 65 },
  { max: 105, size: 80 },
  { max: 220, size: 100 },
  { max: 375, size: 125 },
  { max: 600, size: 150 },
  { max: 1250, size: 200 },
  { max: 1800, size: 250 },
  { max: 2500, size: 300 },
  { max: 3100, size: 350 },
  { max: 4100, size: 400 },
  { max: 5100, size: 450 },
  { max: 6700, size: 500 },
  { max: 9500, size: 600 },
];

export function getPipeSizeFromFlow(flow: number, mapping: ThresholdMapping): PipeSize {
  if (flow <= 0) return mapping[0].size;
  for (const threshold of mapping) {
    if (flow <= threshold.max) {
      return threshold.size;
    }
  }
  // Exceeds max, return largest
  return mapping[mapping.length - 1].size;
}

export function calculateClosedSystemPipe(tr: number): PipeRecommendationResult {
  const flowUSGPM = tr * 2.44;
  return {
    tr,
    flowRateUSGPM: Number(flowUSGPM.toFixed(2)),
    recommendedPipeSizeMm: getPipeSizeFromFlow(flowUSGPM, CLOSED_THRESHOLDS),
  };
}

export function calculateTFASystemPipe(tr: number): PipeRecommendationResult {
  const flowUSGPM = tr * 2.4;
  return {
    tr,
    flowRateUSGPM: Number(flowUSGPM.toFixed(2)),
    recommendedPipeSizeMm: getPipeSizeFromFlow(flowUSGPM, TFA_THRESHOLDS),
  };
}

export function calculateOpenSystemPipe(tr: number): PipeRecommendationResult {
  const flowUSGPM = tr * 4.0;
  return {
    tr,
    flowRateUSGPM: Number(flowUSGPM.toFixed(2)),
    recommendedPipeSizeMm: getPipeSizeFromFlow(flowUSGPM, OPEN_THRESHOLDS),
  };
}

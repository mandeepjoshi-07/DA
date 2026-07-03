'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { HvacSpaceOutput } from '@/types/hvac-calculator';
import { UNITS, HVAC_DECIMAL_PRECISION } from '@/lib/constants/hvac-constants';
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision';
import { Sun, Snowflake, CloudRain } from 'lucide-react';

interface CalculationResultsProps {
  results: HvacSpaceOutput;
  onSeasonChange?: (season: 'summer' | 'winter' | 'monsoon') => void;
}

export const CalculationResults: React.FC<CalculationResultsProps> = ({ results, onSeasonChange }) => {
  const [activeSeason, setActiveSeason] = React.useState<'summer' | 'winter' | 'monsoon'>('summer');
  
  const safeResults = results || ({} as any);
  const space_output = safeResults.space_output || {};
  const mainCalculationResult = space_output.mainCalculationResult || {};
  const winterCal = space_output.winterCal || {};
  const monsoonCal = space_output.monsoonCal || {};

  const formatNumber = (value: number, decimals: number = HVAC_DECIMAL_PRECISION): string => {
    return formatToPrecision(value, CalculationType.HVAC);
  };

  const ResultCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <Card className="page-break-inside-avoid">
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );

  const ResultRow: React.FC<{ label: string; value?: number; unit?: string; decimals?: number }> = ({
    label,
    value,
    unit,
    decimals = HVAC_DECIMAL_PRECISION,
  }) => (
    <div className="flex justify-between items-center py-2 border-b border-gray-100 dark:border-border last:border-b-0">
      <span className="text-sm font-medium text-gray-700 dark:text-foreground">{label}</span>
      <span className="text-sm font-mono text-foreground">
        {formatNumber(Number(value ?? 0), decimals)}
        {unit && <span className="text-gray-500 dark:text-muted-foreground ml-1">{unit}</span>}
      </span>
    </div>
  );

  const SolarGainResults: React.FC<{ solarGainResult: any }> = ({ solarGainResult }) => {
    const sg = solarGainResult || {};
    const totalSolarGain = Object.values(sg).reduce((sum: number, value: any) => sum + (Number(value) || 0), 0);
    
    return (
      <ResultCard title="Solar Gain Results">
        <div className="space-y-1">
          <ResultRow label="N Glass Heat" value={sg.solarGainNglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="NE Glass Heat" value={sg.solarGainNEglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="E Glass Heat" value={sg.solarGainEglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="SE Glass Heat" value={sg.solarGainSEglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="S Glass Heat" value={sg.solarGainSglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="SW Glass Heat" value={sg.solarGainSWglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="W Glass Heat" value={sg.solarGainWglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="NW Glass Heat" value={sg.solarGainNWlassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="Sky Light Heat" value={sg.solarGainSkyLight} unit={UNITS.BTU} />
          <div className="flex justify-between items-center py-2 border-t-2 border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 px-2 rounded">
            <span className="text-sm font-bold text-blue-800 dark:text-blue-400">TOTAL SOLAR GAIN</span>
            <span className="text-sm font-bold text-blue-800 dark:text-blue-400 font-mono">
              {formatNumber(totalSolarGain, 4)} {UNITS.BTU}
            </span>
          </div>
        </div>
      </ResultCard>
    );
  };

  const SolarTransGainWallResults: React.FC<{ solarTransGainWallresult: any }> = ({ solarTransGainWallresult }) => {
    const sw = solarTransGainWallresult || {};
    const totalWallHeat = Object.values(sw).reduce((sum: number, value: any) => sum + (Number(value) || 0), 0);
    
    return (
      <ResultCard title="Solar Trans Gain Wall Results">
        <div className="space-y-1">
          <ResultRow label="N Wall Glass Heat" value={sw.solarTransGainWallNglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="NE Wall Glass Heat" value={sw.solarTransGainWallNEglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="E Wall Glass Heat" value={sw.solarTransGainWallEglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="SE Wall Glass Heat" value={sw.solarTransGainWallSEglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="S Wall Glass Heat" value={sw.solarTransGainWallSglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="SW Wall Glass Heat" value={sw.solarTransGainWallSWglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="W Wall Glass Heat" value={sw.solarTransGainWallWglassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="NW Wall Glass Heat" value={sw.solarTransGainWallNWlassHeatResult} unit={UNITS.BTU} />
          <ResultRow label="Roof Sun Heat" value={sw.solarTransGainWallRoofSunResult} unit={UNITS.BTU} />
          <ResultRow label="Roof Shaded Heat" value={sw.solarTransGainWallRoofShadedResult} unit={UNITS.BTU} />
          <div className="flex justify-between items-center py-2 border-t-2 border-green-200 dark:border-green-500/30 bg-green-50 dark:bg-green-500/10 px-2 rounded">
            <span className="text-sm font-bold text-green-800 dark:text-green-400">TOTAL WALL & ROOF HEAT</span>
            <span className="text-sm font-bold text-green-800 dark:text-green-400 font-mono">
              {formatNumber(totalWallHeat, 4)} {UNITS.BTU}
            </span>
          </div>
        </div>
      </ResultCard>
    );
  };

  const InternalHeatResults: React.FC<{ internalHeatGainResult: any }> = ({ internalHeatGainResult }) => {
    const ih = internalHeatGainResult || {};
    const totalInternalHeat = 
      (ih.internalHeatGainPeopleBtuResult || 0) +
      (ih.internalHeatGainLightBtuResult || 0) +
      (ih.internalHeatGainEqLoadBtuResult || 0);
    
    return (
      <ResultCard title="Internal Heat Gain Results">
        <div className="space-y-1">
          <ResultRow label="People Heat" value={ih.internalHeatGainPeopleBtuResult} unit={UNITS.BTU} />
          <ResultRow label="Light Heat" value={ih.internalHeatGainLightBtuResult} unit={UNITS.BTU} />
          <ResultRow label="Equipment Heat" value={ih.internalHeatGainEqLoadBtuResult} unit={UNITS.BTU} />
          <div className="flex justify-between items-center py-2 border-t-2 border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/10 px-2 rounded">
            <span className="text-sm font-bold text-orange-800 dark:text-orange-400">TOTAL INTERNAL HEAT</span>
            <span className="text-sm font-bold text-orange-800 dark:text-orange-400 font-mono">
              {formatNumber(totalInternalHeat, 4)} {UNITS.BTU}
            </span>
          </div>
        </div>
      </ResultCard>
    );
  };

  const TransGainResults: React.FC<{ transGainExceptWallResult: any }> = ({ transGainExceptWallResult }) => {
    const tg = transGainExceptWallResult || {};
    const totalTransGain = 
      (tg.transGainExceptWallGlassHeatGainResult || 0) +
      (tg.transGainExceptPartitonHeatGainResult || 0) +
      (tg.transGainExceptCeilingHeatGainResult || 0) +
      (tg.transGainExceptFloorHeatGainResult || 0);
    
    return (
      <ResultCard title="Trans Gain Except Wall Results">
        <div className="space-y-1">
          <ResultRow label="Glass Heat Gain" value={tg.transGainExceptWallGlassHeatGainResult} unit={UNITS.BTU} />
          <ResultRow label="Partition Heat Gain" value={tg.transGainExceptPartitonHeatGainResult} unit={UNITS.BTU} />
          <ResultRow label="Ceiling Heat Gain" value={tg.transGainExceptCeilingHeatGainResult} unit={UNITS.BTU} />
          <ResultRow label="Floor Heat Gain" value={tg.transGainExceptFloorHeatGainResult} unit={UNITS.BTU} />
          <div className="flex justify-between items-center py-2 border-t-2 border-purple-200 dark:border-purple-500/30 bg-purple-50 dark:bg-purple-500/10 px-2 rounded">
            <span className="text-sm font-bold text-purple-800 dark:text-purple-400">TOTAL TRANS GAIN</span>
            <span className="text-sm font-bold text-purple-800 dark:text-purple-400 font-mono">
              {formatNumber(totalTransGain, 4)} {UNITS.BTU}
            </span>
          </div>
        </div>
      </ResultCard>
    );
  };

  const OutsideAirResults: React.FC<{ outsideAirResult: any }> = ({ outsideAirResult }) => {
    const oa = outsideAirResult || {};
    const totalOutsideAirHeat = 
      (oa.outsideAirHeatGainResult || 0) +
      (oa.outSideAirHeatSensibleResult || 0) +
      (oa.outSideAirHeatLatentResult || 0);
    
    return (
      <ResultCard title="Outside Air Results">
        <div className="space-y-1">
          <ResultRow label="Ventilation (Person)" value={oa.outSideAirVentilationPerson} unit={UNITS.CFM} />
          <ResultRow label="Ventilation (Air Change)" value={oa.outSideAirVentilationAirChange} unit={UNITS.CFM} />
          <ResultRow label="Max Result" value={oa.maxResult} unit={UNITS.CFM} />
          <ResultRow label="Heat Gain" value={oa.outsideAirHeatGainResult} unit={UNITS.BTU} />
          <ResultRow label="Sensible Heat" value={oa.outSideAirHeatSensibleResult} unit={UNITS.BTU} />
          <ResultRow label="Latent Heat" value={oa.outSideAirHeatLatentResult} unit={UNITS.BTU} />
          <div className="flex justify-between items-center py-2 border-t-2 border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-2 rounded">
            <span className="text-sm font-bold text-red-800 dark:text-red-400">TOTAL OUTSIDE AIR HEAT</span>
            <span className="text-sm font-bold text-red-800 dark:text-red-400 font-mono">
              {formatNumber(totalOutsideAirHeat, 4)} {UNITS.BTU}
            </span>
          </div>
        </div>
      </ResultCard>
    );
  };

  const SummaryCard: React.FC<{ mainCalculationResult: any; season: string }> = ({ mainCalculationResult, season }) => {
    const getSeasonalStyling = (season: string) => {
      switch (season.toLowerCase()) {
        case 'summer':
          return {
            title: 'text-orange-600 dark:text-orange-400',
            icon: <Sun className="h-5 w-5 text-orange-600 dark:text-orange-400" />
          };
        case 'winter':
          return {
            title: 'text-blue-600 dark:text-blue-400',
            icon: <Snowflake className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          };
        case 'monsoon':
          return {
            title: 'text-green-600 dark:text-green-400',
            icon: <CloudRain className="h-5 w-5 text-green-600 dark:text-green-400" />
          };
        default:
          return {
            title: 'text-foreground',
            icon: null
          };
      }
    };

    const styling = getSeasonalStyling(season);

    const m = mainCalculationResult || {};
    return (
      <Card className="border border-border page-break-inside-avoid">
        <CardHeader>
          <CardTitle className={`text-xl ${styling.title} flex items-center gap-2`}>
            {styling.icon}
            {season} Season Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 page-break-inside-avoid">
            <div className="text-center p-4 bg-white dark:bg-muted/30 rounded-lg shadow-sm">
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{formatNumber(Number(m.TR || 0), 4)}</div>
              <div className="text-sm text-gray-600 dark:text-muted-foreground">Tons of Refrigeration</div>
            </div>
            <div className="text-center p-4 bg-white dark:bg-muted/30 rounded-lg shadow-sm">
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">{formatNumber(Number(m.grandTotalHeat || 0), 4)}</div>
              <div className="text-sm text-gray-600 dark:text-muted-foreground">Total Heat Load (BTU)</div>
            </div>
            <div className="text-center p-4 bg-white dark:bg-muted/30 rounded-lg shadow-sm">
              <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">{formatNumber(Number(m.dehumiDifieldCfm || 0), 4)}</div>
              <div className="text-sm text-gray-600 dark:text-muted-foreground">CFM Required</div>
            </div>
          </div>
          
          {/* Section Totals Summary */}
          <div className="mt-6 p-4 bg-white dark:bg-muted/30 rounded-lg shadow-sm page-break-inside-avoid">
            <h4 className="text-lg font-semibold mb-3 text-gray-800 dark:text-foreground">Section Totals Summary</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div className="flex justify-between">
                <span className="font-medium text-blue-700 dark:text-blue-400">Solar Gain:</span>
                <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                  {formatNumber(Number(m.sumOfSolarGainResults || 0), 4)} BTU
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-green-700 dark:text-green-400">Wall & Roof Heat:</span>
                <span className="font-mono font-bold text-green-700 dark:text-green-400">
                  {formatNumber(Number(m.sumOfSolarTransGainWallResults || 0), 4)} BTU
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-orange-700 dark:text-orange-400">Internal Heat:</span>
                <span className="font-mono font-bold text-orange-700 dark:text-orange-400">
                  {formatNumber(
                    (m.internalHeatGainResult?.internalHeatGainPeopleBtuResult || 0) +
                    (m.internalHeatGainResult?.internalHeatGainLightBtuResult || 0) +
                    (m.internalHeatGainResult?.internalHeatGainEqLoadBtuResult || 0), 4
                  )} BTU
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-purple-700 dark:text-purple-400">Trans Gain:</span>
                <span className="font-mono font-bold text-purple-700 dark:text-purple-400">
                  {formatNumber(
                    (m.transGainExceptWallResult?.transGainExceptWallGlassHeatGainResult || 0) +
                    (m.transGainExceptWallResult?.transGainExceptPartitonHeatGainResult || 0) +
                    (m.transGainExceptWallResult?.transGainExceptCeilingHeatGainResult || 0) +
                    (m.transGainExceptWallResult?.transGainExceptFloorHeatGainResult || 0), 4
                  )} BTU
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-red-700 dark:text-red-400">Outside Air Heat:</span>
                <span className="font-mono font-bold text-red-700 dark:text-red-400">
                  {formatNumber(
                    (m.outsideAirResult?.outsideAirHeatGainResult || 0) +
                    (m.outsideAirResult?.outSideAirHeatSensibleResult || 0) +
                    (m.outsideAirResult?.outSideAirHeatLatentResult || 0), 4
                  )} BTU
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium text-indigo-700 dark:text-indigo-400">Room Sensible Heat (RSH):</span>
                <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
                  {formatNumber(Number(m.roomSensibleHeatRSH || 0), 4)} BTU
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const MainCalculationResults: React.FC<{ mainCalculationResult: any }> = ({ mainCalculationResult }) => (
    <ResultCard title="Detailed Calculation Results">
      <div className="space-y-1">
        <ResultRow label="Room Sensible Heat (RSH)" value={mainCalculationResult?.roomSensibleHeatRSH} unit={UNITS.BTU} />
        <ResultRow label="Supply Duct Heat Gain" value={mainCalculationResult?.supplyDuctHeatGainSupplyDuctLeakLossHeatGainFanHP} unit={UNITS.BTU} />
        <ResultRow label="Safety Factor" value={mainCalculationResult?.SafetyFactor} unit={UNITS.BTU} />
        <ResultRow label="ERSH Result" value={mainCalculationResult?.ershResult} unit={UNITS.BTU} />
        <ResultRow label="Room Latent Heat (RLH)" value={mainCalculationResult?.roomLatentHeatRlh} unit={UNITS.BTU} />
        <ResultRow label="Supply Duct Leakage Factor" value={mainCalculationResult?.suppluDuctLeakageFactor} unit={UNITS.BTU} />
        <ResultRow label="Effective Room Latent Heat (ERLH)" value={mainCalculationResult?.effectiveRoomLatentHeatErlh} unit={UNITS.BTU} />
        <ResultRow label="Effective Room Total Heat (ERTH)" value={mainCalculationResult?.effectiveRoomTotalHeatErthSummer} unit={UNITS.BTU} />
        <ResultRow label="Outside Latent Heat Sub Total" value={mainCalculationResult?.outsideLatentHeatSubTotal} unit={UNITS.BTU} />
        <ResultRow label="Duct Heat Gain & Dehumidification" value={mainCalculationResult?.ductHeatGainLeakLossDehumPipe} unit={UNITS.BTU} />
        <ResultRow label="Grand Total Heat" value={mainCalculationResult?.grandTotalHeat} unit={UNITS.BTU} />
        <ResultRow label="TR (Tons of Refrigeration)" value={mainCalculationResult?.TR} unit={UNITS.TR} />
        <ResultRow label="Effective Sensible Heat Factor (ESHF)" value={mainCalculationResult?.effSensibleHeatFactorEshf} />
        <ResultRow label="Dehumidification Temp Rise" value={mainCalculationResult?.dehumTempRise} unit={UNITS.TEMPERATURE} />
        <ResultRow label="Dehumidification CFM" value={mainCalculationResult?.dehumiDifieldCfm} unit={UNITS.CFM} />
        <ResultRow label="CFM per L" value={mainCalculationResult?.cfmLResult} />
        <ResultRow label="Dehumidification SL Result" value={mainCalculationResult?.dehumSlResult} unit={UNITS.TR} />
        <ResultRow label="Monsoon TR" value={mainCalculationResult?.monsoonTr} />
        <ResultRow label="Dehumidification CFM Result" value={mainCalculationResult?.dehCfmResult} />
        <ResultRow label="CFM ACPH" value={mainCalculationResult?.cfmAcph} />
        <ResultRow label="Reheat" value={mainCalculationResult?.reHeat} />
      </div>
    </ResultCard>
  );

  const handleSeasonChange = (value: string) => {
    const season = value as 'summer' | 'winter' | 'monsoon';
    setActiveSeason(season);
    if (onSeasonChange) {
      onSeasonChange(season);
    }
  };

  return (
    <Tabs value={activeSeason} onValueChange={handleSeasonChange} className="w-full">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="summer" className="flex items-center gap-2">
          <Sun className="h-4 w-4" />
          Summer
        </TabsTrigger>
        <TabsTrigger value="winter" className="flex items-center gap-2">
          <Snowflake className="h-4 w-4" />
          Winter
        </TabsTrigger>
        <TabsTrigger value="monsoon" className="flex items-center gap-2">
          <CloudRain className="h-4 w-4" />
          Monsoon
        </TabsTrigger>
      </TabsList>

      <TabsContent value="summer" className="space-y-6">
        <SummaryCard mainCalculationResult={mainCalculationResult} season="Summer" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SolarGainResults solarGainResult={mainCalculationResult.solarGainResult} />
          <SolarTransGainWallResults solarTransGainWallresult={mainCalculationResult.solarTransGainWallresult} />
          <InternalHeatResults internalHeatGainResult={mainCalculationResult.internalHeatGainResult} />
          <TransGainResults transGainExceptWallResult={mainCalculationResult.transGainExceptWallResult} />
          <OutsideAirResults outsideAirResult={mainCalculationResult.outsideAirResult} />
        </div>
        <MainCalculationResults mainCalculationResult={mainCalculationResult} />
      </TabsContent>

      <TabsContent value="winter" className="space-y-6">
        <SummaryCard mainCalculationResult={winterCal} season="Winter" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SolarGainResults solarGainResult={winterCal.solarGainResult} />
          <SolarTransGainWallResults solarTransGainWallresult={winterCal.solarTransGainWallresult} />
          <InternalHeatResults internalHeatGainResult={winterCal.internalHeatGainResult} />
          <TransGainResults transGainExceptWallResult={winterCal.transGainExceptWallResult} />
          <OutsideAirResults outsideAirResult={winterCal.outsideAirResult} />
        </div>
        <MainCalculationResults mainCalculationResult={winterCal} />
      </TabsContent>

      <TabsContent value="monsoon" className="space-y-6">
        <SummaryCard mainCalculationResult={monsoonCal} season="Monsoon" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SolarGainResults solarGainResult={monsoonCal.solarGainResult} />
          <SolarTransGainWallResults solarTransGainWallresult={monsoonCal.solarTransGainWallresult} />
          <InternalHeatResults internalHeatGainResult={monsoonCal.internalHeatGainResult} />
          <TransGainResults transGainExceptWallResult={monsoonCal.transGainExceptWallResult} />
          <OutsideAirResults outsideAirResult={monsoonCal.outsideAirResult} />
        </div>
        <MainCalculationResults mainCalculationResult={monsoonCal} />
      </TabsContent>
    </Tabs>
  );
};

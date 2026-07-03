'use client';

import React, { useState, useEffect } from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { BaseInput } from './BaseInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { UnitSystem } from '@/lib/constants/preferences';
import { getAreaUnitLabel, getLengthUnitLabel } from '@/lib/utils/unit-utils';
import { GLASS_TYPES, getGlassTypeForFactor } from '@/lib/constants/hvac-constants';

interface GlassAreasSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: Partial<HvacFormData>;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
  unitSystem?: UnitSystem;
}

const GLASS_FACTOR_KEYS = [
  'nGlassFactor', 'neGlassFactor', 'eGlassFactor', 'seGlassFactor',
  'sGlassFactor', 'swGlassFactor', 'wGlassFactor', 'nwGlassFactor', 'skyLightFactor',
] as const;

export const GlassAreasSection: React.FC<GlassAreasSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
  unitSystem = UnitSystem.IMPERIAL,
}) => {
  const getAreaUnit = () => getAreaUnitLabel(unitSystem);
  const getLengthUnit = () => getLengthUnitLabel(unitSystem);

  // Derive initial glass type from values.glassType (saved) or from the first factor value
  const firstFactor = Number(values.nGlassFactor ?? 0.56);
  const [selectedGlassType, setSelectedGlassType] = useState<string>(
    (values as any).glassType || getGlassTypeForFactor(firstFactor)
  );

  // Track per-factor validation errors (> 1.0)
  const [factorErrors, setFactorErrors] = useState<Partial<Record<string, string>>>({});

  // When the default factor loaded from settings changes (on first mount), sync the dropdown
  useEffect(() => {
    // If glassType is saved, use it; otherwise derive from factor
    if ((values as any).glassType) {
      setSelectedGlassType((values as any).glassType);
    } else {
      const factor = Number(values.nGlassFactor ?? 0.56);
      setSelectedGlassType(getGlassTypeForFactor(factor));
    }
  }, [(values as any).glassType, values.nGlassFactor]);

  const handleGlassTypeChange = (typeValue: string) => {
    setSelectedGlassType(typeValue);
    const glassType = GLASS_TYPES.find(t => t.value === typeValue);
    if (!glassType) return;
    const midpoint = String(glassType.midpoint);
    GLASS_FACTOR_KEYS.forEach(k => onValueChange(k as keyof HvacFormData, midpoint));
    // Save glassType into form data so it persists to DB
    onValueChange('glassType' as keyof HvacFormData, typeValue);
    setFactorErrors({});
  };

  const handleFactorChange = (factorKey: string, value: string) => {
    const num = parseFloat(value);
    // Show error if > 1 but still update so user can type freely
    if (!isNaN(num) && num > 1) {
      setFactorErrors(prev => ({ ...prev, [factorKey]: 'Glass factor cannot exceed 1.0' }));
      // Clamp to 1.0
      onValueChange(factorKey as keyof HvacFormData, '1');
      setSelectedGlassType(getGlassTypeForFactor(1));
      return;
    }
    setFactorErrors(prev => { const next = { ...prev }; delete next[factorKey]; return next; });
    onValueChange(factorKey as keyof HvacFormData, value);
    if (!isNaN(num)) {
      setSelectedGlassType(getGlassTypeForFactor(num));
    }
  };

  const selectedTypeInfo = GLASS_TYPES.find(t => t.value === selectedGlassType);

  const glassFields = [
    {
      key: 'nGlass',
      label: 'N - Glass',
      lengthKey: 'nGlassLength',
      widthKey: 'nGlassWidth',
      factorKey: 'nGlassFactor' as keyof HvacFormData,
    },
    {
      key: 'neGlass',
      label: 'NE - Glass',
      lengthKey: 'neGlassLength',
      widthKey: 'neGlassWidth',
      factorKey: 'neGlassFactor' as keyof HvacFormData,
    },
    {
      key: 'eGlass',
      label: 'E - Glass',
      lengthKey: 'eGlassLength',
      widthKey: 'eGlassWidth',
      factorKey: 'eGlassFactor' as keyof HvacFormData,
    },
    {
      key: 'seGlass',
      label: 'SE - Glass',
      lengthKey: 'seGlassLength',
      widthKey: 'seGlassWidth',
      factorKey: 'seGlassFactor' as keyof HvacFormData,
    },
    {
      key: 'sGlass',
      label: 'S - Glass',
      lengthKey: 'sGlassLength',
      widthKey: 'sGlassWidth',
      factorKey: 'sGlassFactor' as keyof HvacFormData,
    },
    {
      key: 'swGlass',
      label: 'SW - Glass',
      lengthKey: 'swGlassLength',
      widthKey: 'swGlassWidth',
      factorKey: 'swGlassFactor' as keyof HvacFormData,
    },
    {
      key: 'wGlass',
      label: 'W - Glass',
      lengthKey: 'wGlassLength',
      widthKey: 'wGlassWidth',
      factorKey: 'wGlassFactor' as keyof HvacFormData,
    },
    {
      key: 'nwGlass',
      label: 'NW - Glass',
      lengthKey: 'nwGlassLength',
      widthKey: 'nwGlassWidth',
      factorKey: 'nwGlassFactor' as keyof HvacFormData,
    },
    {
      key: 'skyLight',
      label: 'Sky Light',
      lengthKey: 'skyLightLength',
      widthKey: 'skyLightWidth',
      factorKey: 'skyLightFactor' as keyof HvacFormData,
    },
  ] as const;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Glass Areas</CardTitle>
        <p className="text-sm text-gray-600 dark:text-muted-foreground">Enter glass dimensions or areas for each direction. Areas will be auto-calculated from length × width.</p>
      </CardHeader>
      <CardContent>
        {/* Glass Type Selector */}
        <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-lg">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 space-y-1">
              <Label className="text-sm font-medium text-gray-700 dark:text-foreground">Glass Type</Label>
              <Select value={selectedGlassType} onValueChange={handleGlassTypeChange}>
                <SelectTrigger className="bg-white dark:bg-background w-full sm:max-w-xs">
                  <SelectValue placeholder="Select glass type" />
                </SelectTrigger>
                <SelectContent>
                  {GLASS_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedTypeInfo && (
              <div className="text-xs text-blue-700 dark:text-blue-400 bg-blue-100 dark:bg-blue-500/15 px-3 py-2 rounded-md space-y-0.5 min-w-[180px]">
                <p className="font-semibold">{selectedTypeInfo.label}</p>
                <p>Factor range: {selectedTypeInfo.min} – {selectedTypeInfo.max}</p>
                <p>Applied value: {selectedTypeInfo.midpoint}</p>
              </div>
            )}
          </div>
          <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">
            Selecting a glass type sets all direction factors to its midpoint. You can still edit individual factors below.
          </p>
          {/* Warning if factors are not all equal */}
          {(() => {
            const factorValues = GLASS_FACTOR_KEYS.map(k => Number(values[k as keyof typeof values] ?? 0))
            const allSame = factorValues.every(v => v === factorValues[0])
            return !allSame ? (
              <p className="text-xs text-amber-600 mt-1 font-medium">
                ⚠ Not all glass factors are the same. Different directions have different factor values.
              </p>
            ) : null
          })()}
        </div>

        <div className="space-y-6">
          {glassFields.map(({ key, label, lengthKey, widthKey, factorKey }) => (
            <div key={key} className="border rounded-lg p-4 space-y-4">
              <h4 className="font-medium text-sm text-gray-700 dark:text-foreground">{label}</h4>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <BaseInput
                  label="Length"
                  name={lengthKey}
                  value={values[lengthKey] || ''}
                  onChange={(value) => onValueChange(lengthKey, value)}
                  error={errors[lengthKey]?.message}
                  type="number"
                  unit={getLengthUnit()}
                  required={false}
                  placeholder="0.00"
                />
                <BaseInput
                  label="Width"
                  name={widthKey}
                  value={values[widthKey] || ''}
                  onChange={(value) => onValueChange(widthKey, value)}
                  error={errors[widthKey]?.message}
                  type="number"
                  unit={getLengthUnit()}
                  required={false}
                  placeholder="0.00"
                />
                <BaseInput
                  label="Area (Auto-calculated)"
                  name={key}
                  value={values[key] || ''}
                  onChange={(value) => onValueChange(key, value)}
                  error={errors[key]?.message}
                  type="number"
                  unit={getAreaUnit()}
                  required={false}
                  placeholder="0.00"
                  disabled={true}
                  className="bg-gray-50 dark:bg-muted/30"
                />
                <div className="space-y-2">
                  <label htmlFor={`${factorKey}`} className="text-sm font-medium">
                    Factor (max 1.0)
                  </label>
                  <input
                    id={`${factorKey}`}
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={values[factorKey] ?? 0.56}
                    onChange={(e) => handleFactorChange(factorKey as string, e.target.value)}
                    placeholder="0.56"
                    className={`flex h-10 w-full rounded-md border bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring ${
                      factorErrors[factorKey as string] ? 'border-red-500' : 'border-input'
                    }`}
                  />
                  {factorErrors[factorKey as string] && (
                    <p className="text-sm text-red-500">{factorErrors[factorKey as string]}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

'use client';

import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { BaseInput } from './BaseInput';
import { ValidatedLengthWidthAreaInput } from './ValidatedLengthWidthAreaInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { UnitSystem } from '@/lib/constants/preferences';

interface SolarGainWallSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: Partial<HvacFormData>;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
  validationErrors?: (field: keyof HvacFormData) => { field: string; message: string; type: string } | undefined;
  unitSystem?: UnitSystem;
}

export const SolarGainWallSection: React.FC<SolarGainWallSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
  validationErrors,
  unitSystem = UnitSystem.IMPERIAL,
}) => {
  const wallGlassFields = [
    {
      key: 'nTransGainWallGlass',
      label: 'N - Trans Gain Wall Glass',
      lengthKey: 'nTransGainWallGlassLength',
      widthKey: 'nTransGainWallGlassWidth',
      factorKey: 'nWallFactor' as keyof HvacFormData,
      defaultFactor: 0.36,
    },
    {
      key: 'neTransGainWallGlass',
      label: 'NE - Trans Gain Wall Glass',
      lengthKey: 'neTransGainWallGlassLength',
      widthKey: 'neTransGainWallGlassWidth',
      factorKey: 'neWallFactor' as keyof HvacFormData,
      defaultFactor: 0.36,
    },
    {
      key: 'eTransGainWallGlass',
      label: 'E - Trans Gain Wall Glass',
      lengthKey: 'eTransGainWallGlassLength',
      widthKey: 'eTransGainWallGlassWidth',
      factorKey: 'eWallFactor' as keyof HvacFormData,
      defaultFactor: 0.36,
    },
    {
      key: 'seTransGainWallGlass',
      label: 'SE - Trans Gain Wall Glass',
      lengthKey: 'seTransGainWallGlassLength',
      widthKey: 'seTransGainWallGlassWidth',
      factorKey: 'seWallFactor' as keyof HvacFormData,
      defaultFactor: 0.36,
    },
    {
      key: 'sTransGainWallGlass',
      label: 'S - Trans Gain Wall Glass',
      lengthKey: 'sTransGainWallGlassLength',
      widthKey: 'sTransGainWallGlassWidth',
      factorKey: 'sWallFactor' as keyof HvacFormData,
      defaultFactor: 0.36,
    },
    {
      key: 'swTransGainWallGlass',
      label: 'SW - Trans Gain Wall Glass',
      lengthKey: 'swTransGainWallGlassLength',
      widthKey: 'swTransGainWallGlassWidth',
      factorKey: 'swWallFactor' as keyof HvacFormData,
      defaultFactor: 0.36,
    },
    {
      key: 'wTransGainWallGlass',
      label: 'W - Trans Gain Wall Glass',
      lengthKey: 'wTransGainWallGlassLength',
      widthKey: 'wTransGainWallGlassWidth',
      factorKey: 'wWallFactor' as keyof HvacFormData,
      defaultFactor: 0.36,
    },
    {
      key: 'nwTransGainWallGlass',
      label: 'NW - Trans Gain Wall Glass',
      lengthKey: 'nwTransGainWallGlassLength',
      widthKey: 'nwTransGainWallGlassWidth',
      factorKey: 'nwWallFactor' as keyof HvacFormData,
      defaultFactor: 0.36,
    },
  ] as const;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Solar Gain Wall Glass Areas</CardTitle>
        <p className="text-sm text-gray-600 dark:text-muted-foreground">Enter solar gain wall glass areas for each direction</p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {wallGlassFields.map(({ key, label, lengthKey, widthKey, factorKey, defaultFactor }) => (
            <div key={key} className="space-y-2">
              <ValidatedLengthWidthAreaInput
                label={label}
                lengthField={lengthKey}
                widthField={widthKey}
                areaField={key}
                lengthValue={values[lengthKey] || 0}
                widthValue={values[widthKey] || 0}
                areaValue={values[key] || 0}
                onLengthChange={(value) => onValueChange(lengthKey, value)}
                onWidthChange={(value) => onValueChange(widthKey, value)}
                lengthError={validationErrors?.(lengthKey)?.message || errors[lengthKey]?.message}
                widthError={validationErrors?.(widthKey)?.message || errors[widthKey]?.message}
                areaError={validationErrors?.(key)?.message || errors[key]?.message}
                unitSystem={unitSystem}
              />
              <BaseInput
                label="Factor"
                name={factorKey as string}
                value={values[factorKey] ?? defaultFactor}
                onChange={(value) => onValueChange(factorKey, value)}
                type="number"
                required={false}
                placeholder={String(defaultFactor)}
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          <div className="space-y-2">
            <ValidatedLengthWidthAreaInput
              label="Roof Sun"
              lengthField="roofSunLength"
              widthField="roofSunWidth"
              areaField="roofSun"
              lengthValue={values.roofSunLength || 0}
              widthValue={values.roofSunWidth || 0}
              areaValue={values.roofSun || 0}
              onLengthChange={(value) => onValueChange('roofSunLength', value)}
              onWidthChange={(value) => onValueChange('roofSunWidth', value)}
              lengthError={validationErrors?.('roofSunLength')?.message || errors.roofSunLength?.message}
              widthError={validationErrors?.('roofSunWidth')?.message || errors.roofSunWidth?.message}
              areaError={validationErrors?.('roofSun')?.message || errors.roofSun?.message}
              unitSystem={unitSystem}
            />
            <BaseInput
              label="Factor"
              name="roofSunFactor"
              value={values.roofSunFactor ?? 0.55}
              onChange={(value) => onValueChange('roofSunFactor', value)}
              type="number"
              required={false}
              placeholder="0.55"
            />
          </div>

          <div className="space-y-2">
            <ValidatedLengthWidthAreaInput
              label="Roof Shaded"
              lengthField="roofShadedLength"
              widthField="roofShadedWidth"
              areaField="roofShaded"
              lengthValue={values.roofShadedLength || 0}
              widthValue={values.roofShadedWidth || 0}
              areaValue={values.roofShaded || 0}
              onLengthChange={(value) => onValueChange('roofShadedLength', value)}
              onWidthChange={(value) => onValueChange('roofShadedWidth', value)}
              lengthError={validationErrors?.('roofShadedLength')?.message || errors.roofShadedLength?.message}
              widthError={validationErrors?.('roofShadedWidth')?.message || errors.roofShadedWidth?.message}
              areaError={validationErrors?.('roofShaded')?.message || errors.roofShaded?.message}
              unitSystem={unitSystem}
            />
            <BaseInput
              label="Factor"
              name="roofShadedFactor"
              value={values.roofShadedFactor ?? 0.36}
              onChange={(value) => onValueChange('roofShadedFactor', value)}
              type="number"
              required={false}
              placeholder="0.36"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

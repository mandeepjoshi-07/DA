'use client';

import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { BaseInput } from './BaseInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { INDIA_UTILITY_VALUES, UTILITY_OPTIONS } from '@/lib/constants/india-utility-values';
import { HVAC_DECIMAL_PRECISION } from '@/lib/constants/hvac-constants'
import { formatToPrecision, CalculationType } from '@/lib/constants/decimal-precision';
import { UnitSystem } from '@/lib/constants/preferences';
import { getAreaUnitLabel } from '@/lib/utils/unit-utils';

interface InternalHeatSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: Partial<HvacFormData>;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
  unitSystem?: UnitSystem;
}

export const InternalHeatSection: React.FC<InternalHeatSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
  unitSystem = UnitSystem.IMPERIAL,
}) => {
  const getAreaUnit = () => getAreaUnitLabel(unitSystem);
  
  const handleUtilityChange = (utilityType: string) => {
    onValueChange('utility', utilityType);
    
    // Auto-populate sensible and latent heat based on utility selection
    if (utilityType && INDIA_UTILITY_VALUES[utilityType] && utilityType !== 'other') {
      const utilityValues = INDIA_UTILITY_VALUES[utilityType];
      onValueChange('sensibleHeat', utilityValues.sensibleHeat.toString());
      onValueChange('latentHeat', utilityValues.latentHeat.toString());
    } else if (utilityType === 'other') {
      // Clear values for "Other" type to allow user input
      onValueChange('sensibleHeat', '');
      onValueChange('latentHeat', '');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Internal Heat Sources</CardTitle>
        <p className="text-sm text-gray-600 dark:text-muted-foreground">Enter internal heat generation parameters for India</p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Utility Type Dropdown */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-foreground">
              Utility Type<span className="ml-2 text-red-600">*</span>
            </label>
            <select
              value={values.utility || ''}
              onChange={(e) => handleUtilityChange(e.target.value)}
              className="flex h-10 w-full rounded-md border border-gray-300 dark:border-border bg-white dark:bg-background px-3 py-2 text-sm text-gray-700 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="" disabled>Select utility type</option>
              {UTILITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.utility && (
              <p className="text-sm text-red-600">{errors.utility.message}</p>
            )}
            <p className="text-xs text-gray-500 dark:text-muted-foreground">
              Select utility type to auto-populate heat values for India
            </p>
            {values.utility && INDIA_UTILITY_VALUES[values.utility] && (
              <div className="mt-2 p-3 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded-md">
                <p className="text-sm font-medium text-green-800 dark:text-green-400">
                  {INDIA_UTILITY_VALUES[values.utility].description}
                </p>
                <div className="mt-1 text-xs text-green-700 dark:text-green-400">
                  <span className="font-medium">Sensible Heat:</span> {INDIA_UTILITY_VALUES[values.utility].sensibleHeat} BTU/person | 
                  <span className="font-medium ml-2">Latent Heat:</span> {INDIA_UTILITY_VALUES[values.utility].latentHeat} BTU/person
                </div>
              </div>
            )}
          </div>
          <BaseInput
            label="Occupancy"
            name="occupancy"
            value={values.occupancy || ''}
            onChange={(value) => onValueChange('occupancy', value)}
            error={errors.occupancy?.message}
            type="number"
            unit="people"
            required={true}
            allowDecimals={false}
            placeholder="0"
          />
          
          <BaseInput
            label="Lighting Load"
            name="lighting"
            value={values.lighting || ''}
            onChange={(value) => onValueChange('lighting', value)}
            error={errors.lighting?.message}
            type="number"
            unit={`W/${getAreaUnit()}`}
            required={true}
            placeholder="0.00"
          />
          
          {/* Display calculated lightInternalHeatValue */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-foreground">
              Light Heat (Total Watts)
            </label>
            <div className="flex items-center space-x-2">
              <input
                value={values.size_sqrft && values.lighting ? formatToPrecision(values.size_sqrft * values.lighting, CalculationType.GENERAL) : '0'}
                readOnly
                className="flex h-10 w-full rounded-md border border-input bg-gray-50 dark:bg-muted/30 px-3 py-2 text-sm text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Calculated automatically"
              />
              <span className="text-sm text-gray-500 dark:text-muted-foreground">W</span>
            </div>
            <p className="text-xs text-gray-500 dark:text-muted-foreground">
              Calculated: Area ({values.size_sqrft || 0} {getAreaUnit()}) × Lighting ({values.lighting || 0} W/{getAreaUnit()}) = {values.size_sqrft && values.lighting ? formatToPrecision(values.size_sqrft * values.lighting, CalculationType.GENERAL) : 0} W
            </p>
          </div>
          
          <BaseInput
            label="Equipment Load"
            name="eqLoad"
            value={values.eqLoad || ''}
            onChange={(value) => onValueChange('eqLoad', value)}
            error={errors.eqLoad?.message}
            type="number"
            unit="kW"
            required={false}
            placeholder="0.00"
          />
          
          <BaseInput
            label="Sensible Heat"
            name="sensibleHeat"
            value={values.sensibleHeat || ''}
            onChange={(value) => onValueChange('sensibleHeat', value)}
            error={errors.sensibleHeat?.message}
            type="number"
            unit="BTU"
            required={values.utility === 'other'}
            placeholder="0.00"
            readOnly={!!values.utility && values.utility !== 'other'}
          />
          
          <BaseInput
            label="Latent Heat"
            name="latentHeat"
            value={values.latentHeat || ''}
            onChange={(value) => onValueChange('latentHeat', value)}
            error={errors.latentHeat?.message}
            type="number"
            unit="BTU"
            required={values.utility === 'other'}
            placeholder="0.00"
            readOnly={!!values.utility && values.utility !== 'other'}
          />
        </div>
      </CardContent>
    </Card>
  );
};

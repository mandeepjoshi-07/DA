'use client';

import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { BaseInput } from './BaseInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { UnitSystem } from '@/lib/constants/preferences';

interface ADPSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: Partial<HvacFormData>;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
  unitSystem?: UnitSystem;
}

export const ADPSection: React.FC<ADPSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
  unitSystem,
}) => {
  const tempUnit = unitSystem === UnitSystem.SI ? '°C' : '°F'
  return (
    <Card>
      <CardHeader>
        <CardTitle>ADP (Apparatus Dew Point)</CardTitle>
        <p className="text-sm text-gray-600 dark:text-muted-foreground">Enter the apparatus dew point temperature</p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <BaseInput
              label="Selected ADP"
              name="selected"
              value={values.selected || ''}
              onChange={(value) => onValueChange('selected', value)}
              error={errors.selected?.message}
              type="number"
              unit={tempUnit}
              required={true}
              placeholder="54"
            />
            <p className="text-xs text-gray-500 dark:text-muted-foreground">
              Default value comes from company settings
            </p>
          </div>

          <div className="space-y-2">
            <BaseInput
              label="Indicated ADP"
              name="indicated"
              value={values.indicated || ''}
              onChange={(value) => onValueChange('indicated', value)}
              error={errors.indicated?.message}
              type="number"
              unit={tempUnit}
              required={true}
              placeholder="55"
            />
            <p className="text-xs text-gray-500 dark:text-muted-foreground">
              Default value comes from company settings
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

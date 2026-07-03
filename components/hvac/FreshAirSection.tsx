'use client';

import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { BaseInput } from './BaseInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface FreshAirSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: Partial<HvacFormData>;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
}

export const FreshAirSection: React.FC<FreshAirSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
}) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Fresh Air & Ventilation</CardTitle>
        <p className="text-sm text-gray-600 dark:text-muted-foreground">Enter fresh air and ventilation parameters</p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <BaseInput
              label="Fresh Air"
              name="freshAir"
              value={values.freshAir || ''}
              onChange={(value) => onValueChange('freshAir', value)}
              error={errors.freshAir?.message}
              type="number"
              unit="CFM/person"
              required={true}
              placeholder="0.00"
              readOnly={true}
            />
            <p className="text-xs text-gray-500 dark:text-muted-foreground">
              This field is read-only and will be calculated automatically
            </p>
          </div>
          
          <BaseInput
            label="Air Change"
            name="AirChange"
            value={values.AirChange || ''}
            onChange={(value) => onValueChange('AirChange', value)}
            error={errors.AirChange?.message}
            type="number"
            unit="ACH"
            required={true}
            placeholder="0.00"
          />
        </div>
      </CardContent>
    </Card>
  );
};

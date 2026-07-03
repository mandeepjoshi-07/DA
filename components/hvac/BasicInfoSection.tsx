'use client';

import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { BaseInput } from './BaseInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { UnitSystem } from '@/lib/constants/preferences';
import { getAreaUnitLabel, getLengthUnitLabel } from '@/lib/utils/unit-utils';

interface BasicInfoSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: Partial<HvacFormData>;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
  unitSystem?: UnitSystem;
}

export const BasicInfoSection: React.FC<BasicInfoSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
  unitSystem = UnitSystem.IMPERIAL,
}) => {
  const getAreaUnit = () => getAreaUnitLabel(unitSystem);
  const getLengthUnit = () => getLengthUnitLabel(unitSystem);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Basic Information</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <BaseInput
            label="Project Name"
            name="projectName"
            value={values.projectName || ''}
            onChange={(value) => onValueChange('projectName', value)}
            error={errors.projectName?.message}
            required
            placeholder="Enter project name"
          />
          
          <BaseInput
            label="Space Name"
            name="space_name"
            value={values.space_name || ''}
            onChange={(value) => onValueChange('space_name', value)}
            error={errors.space_name?.message}
            required
            placeholder="Enter space name"
          />
          
          <BaseInput
            label="Size"
            name="size_sqrft"
            value={values.size_sqrft || ''}
            onChange={(value) => onValueChange('size_sqrft', value)}
            error={errors.size_sqrft?.message}
            type="number"
            unit={getAreaUnit()}
            required
            placeholder="0.00"
          />
          
          <BaseInput
            label="Height"
            name="height"
            value={values.height || ''}
            onChange={(value) => onValueChange('height', value)}
            error={errors.height?.message}
            type="number"
            unit={getLengthUnit()}
            required
            placeholder="0.00"
          />
          
          <BaseInput
            label="Date"
            name="date"
            value={values.date || ''}
            onChange={(value) => onValueChange('date', value)}
            error={errors.date?.message}
            placeholder="Enter date"
          />
          
          <BaseInput
            label="Revision"
            name="rev"
            value={values.rev || ''}
            onChange={(value) => onValueChange('rev', value)}
            error={errors.rev?.message}
            placeholder="Enter revision"
          />
        </div>
      </CardContent>
    </Card>
  );
};

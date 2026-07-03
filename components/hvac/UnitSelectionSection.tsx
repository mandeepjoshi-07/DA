'use client';

import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { BaseInput } from './BaseInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const PROPOSED_UNIT_OPTIONS = [
  'Ductable',
  '4 Way Cassette',
  '1 Way Cassette',
  '2 Way Cassette',
  'DX Split',
  'High Wall',
  'TFA Unit',
  'FCU',
  'AHU',
  'Other',
];

const FLOOR_OPTIONS = [
  'Basement',
  'Ground Floor',
  '1st Floor',
  '2nd Floor',
  '3rd Floor',
  '4th Floor',
  '5th Floor',
  '6th Floor',
  '7th Floor',
  '8th Floor',
  '9th Floor',
  '10th Floor',
];

interface UnitSelectionSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: Partial<HvacFormData>;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
}

export const UnitSelectionSection: React.FC<UnitSelectionSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
}) => {
  return (
    <div className="space-y-4">
      {/* Floor Name */}
      <Card>
        <CardHeader>
          <CardTitle>Floor Details</CardTitle>
          <p className="text-sm text-gray-600 dark:text-muted-foreground">Select the floor for this space</p>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-foreground">Floor Name</label>
            <select
              value={values.floorName || ''}
              onChange={(e) => onValueChange('floorName', e.target.value)}
              className="w-full border border-gray-300 dark:border-border rounded-md px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select Floor</option>
              {FLOOR_OPTIONS.map((floor) => (
                <option key={floor} value={floor}>{floor}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Unit Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Unit Selection</CardTitle>
          <p className="text-sm text-gray-600 dark:text-muted-foreground">Select and configure the AC unit for this space</p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Proposed Unit */}
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium text-gray-700 dark:text-foreground">Proposed Unit</label>
              <select
                value={values.proposedUnit || ''}
                onChange={(e) => onValueChange('proposedUnit', e.target.value)}
                className="w-full border border-gray-300 dark:border-border rounded-md px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select Unit Type</option>
                {PROPOSED_UNIT_OPTIONS.map((unit) => (
                  <option key={unit} value={unit}>{unit}</option>
                ))}
              </select>
            </div>

            {/* Selected HP */}
            <BaseInput
              label="Selected HP"
              name="selectedHP"
              value={values.selectedHP?.toString() || ''}
              onChange={(value) => onValueChange('selectedHP', value)}
              error={errors.selectedHP?.message}
              type="number"
              unit="HP"
              placeholder="e.g. 2.0"
            />

            {/* Total HP */}
            <BaseInput
              label="Total HP"
              name="totalHP"
              value={values.totalHP?.toString() || ''}
              onChange={(value) => onValueChange('totalHP', value)}
              error={errors.totalHP?.message}
              type="number"
              unit="HP"
              placeholder="e.g. 4.0"
            />

            {/* IDU HP */}
            <BaseInput
              label="IDU HP"
              name="iduHP"
              value={values.iduHP?.toString() || ''}
              onChange={(value) => onValueChange('iduHP', value)}
              error={errors.iduHP?.message}
              type="number"
              unit="HP"
              placeholder="e.g. 2.0"
            />

            {/* ODU HP */}
            <BaseInput
              label="ODU HP"
              name="oduHP"
              value={values.oduHP?.toString() || ''}
              onChange={(value) => onValueChange('oduHP', value)}
              error={errors.oduHP?.message}
              type="number"
              unit="HP"
              placeholder="e.g. 2.0"
            />

          </div>
        </CardContent>
      </Card>
    </div>
  );
};

'use client';

import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { BaseInput } from './BaseInput';
import { PartitionLengthWidthInput } from './PartitionLengthWidthInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { UnitSystem } from '@/lib/constants/preferences';
import { getAreaUnitLabel, getLengthUnitLabel } from '@/lib/utils/unit-utils';

interface GainExceptWallSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: Partial<HvacFormData>;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
  unitSystem?: UnitSystem;
}

export const GainExceptWallSection: React.FC<GainExceptWallSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
  unitSystem = UnitSystem.IMPERIAL,
}) => {
  const getAreaUnit = () => getAreaUnitLabel(unitSystem);
  const getLengthUnit = () => getLengthUnitLabel(unitSystem);

  const allGlassArea = (
    (values.nGlass || 0) +
    (values.neGlass || 0) +
    (values.eGlass || 0) +
    (values.seGlass || 0) +
    (values.sGlass || 0) +
    (values.swGlass || 0) +
    (values.wGlass || 0) +
    (values.nwGlass || 0) +
    (values.skyLight || 0)
  );

  const ceilingArea = values.size_sqrft || 0;
  const floorArea = values.size_sqrft || 0;

  // Calculate individual partition areas
  const partitionNorthArea = (values.partitionNorthLength || 0) * (values.partitionNorthWidth || 0);
  const partitionSouthArea = (values.partitionSouthLength || 0) * (values.partitionSouthWidth || 0);
  const partitionEastArea = (values.partitionEastLength || 0) * (values.partitionEastWidth || 0);
  const partitionWestArea = (values.partitionWestLength || 0) * (values.partitionWestWidth || 0);
  
  // Calculate total partition area
  const totalPartitionArea = partitionNorthArea + partitionSouthArea + partitionEastArea + partitionWestArea;
  
  // Update the partition field with the total (only when it actually changes)
  React.useEffect(() => {
    const currentTotal = (values.partitionNorthLength || 0) * (values.partitionNorthWidth || 0) +
                        (values.partitionSouthLength || 0) * (values.partitionSouthWidth || 0) +
                        (values.partitionEastLength || 0) * (values.partitionEastWidth || 0) +
                        (values.partitionWestLength || 0) * (values.partitionWestWidth || 0);
    
    const existingTotal = values.partition || 0;
    if (currentTotal !== existingTotal) {
      onValueChange('partition', currentTotal.toString());
    }
  }, [values.partitionNorthLength, values.partitionNorthWidth, values.partitionSouthLength, values.partitionSouthWidth, values.partitionEastLength, values.partitionEastWidth, values.partitionWestLength, values.partitionWestWidth, onValueChange]);

  const partitionFields = [
    { 
      key: 'partitionNorth', 
      label: 'North Partition',
      lengthKey: 'partitionNorthLength',
      widthKey: 'partitionNorthWidth',
      areaValue: partitionNorthArea
    },
    { 
      key: 'partitionSouth', 
      label: 'South Partition',
      lengthKey: 'partitionSouthLength',
      widthKey: 'partitionSouthWidth',
      areaValue: partitionSouthArea
    },
    { 
      key: 'partitionEast', 
      label: 'East Partition',
      lengthKey: 'partitionEastLength',
      widthKey: 'partitionEastWidth',
      areaValue: partitionEastArea
    },
    { 
      key: 'partitionWest', 
      label: 'West Partition',
      lengthKey: 'partitionWestLength',
      widthKey: 'partitionWestWidth',
      areaValue: partitionWestArea
    },
  ] as const;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Trans. Gain Except Walls & Roof</CardTitle>
        <p className="text-sm text-gray-600 dark:text-muted-foreground">All Glass is auto-summed. Ceiling/Floor use Area. Enter Partition only.</p>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* Auto-calculated areas with editable factors */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <BaseInput
                label="All Glass"
                name="allGlass"
                value={allGlassArea}
                onChange={() => {}}
                type="number"
                unit={getAreaUnit()}
                disabled
                placeholder="0.00"
              />
              <BaseInput
                label="Factor"
                name="allGlassFactor"
                value={values.allGlassFactor ?? 1.13}
                onChange={(value) => onValueChange('allGlassFactor', value)}
                type="number"
                required={false}
                placeholder="1.13"
              />
            </div>

            <div className="space-y-2">
              <BaseInput
                label="Total Partition Area"
                name="totalPartition"
                value={totalPartitionArea}
                onChange={() => {}}
                type="number"
                unit={getAreaUnit()}
                disabled
                placeholder="0.00"
              />
              <BaseInput
                label="Factor"
                name="partitionFactor"
                value={values.partitionFactor ?? 0.32}
                onChange={(value) => onValueChange('partitionFactor', value)}
                type="number"
                required={false}
                placeholder="0.32"
              />
            </div>

            <div className="space-y-2">
              <BaseInput
                label="Ceiling Area"
                name="ceilingArea"
                value={ceilingArea}
                onChange={() => {}}
                type="number"
                unit={getAreaUnit()}
                disabled
                placeholder="0.00"
              />
              <BaseInput
                label="Factor"
                name="ceilingFactor"
                value={values.ceilingFactor ?? 0.32}
                onChange={(value) => onValueChange('ceilingFactor', value)}
                type="number"
                required={false}
                placeholder="0.32"
              />
            </div>

            <div className="space-y-2">
              <BaseInput
                label="Floor Area"
                name="floorArea"
                value={floorArea}
                onChange={() => {}}
                type="number"
                unit={getAreaUnit()}
                disabled
                placeholder="0.00"
              />
              <BaseInput
                label="Factor"
                name="floorFactor"
                value={values.floorFactor ?? 0.38}
                onChange={(value) => onValueChange('floorFactor', value)}
                type="number"
                required={false}
                placeholder="0.38"
              />
            </div>
          </div>

          {/* Partition direction inputs */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-gray-700 dark:text-foreground">Partition Areas by Direction</h4>
              <div className="text-xs text-gray-500 dark:text-muted-foreground bg-blue-50 dark:bg-blue-500/10 px-2 py-1 rounded">
                Max: 1,000 {getLengthUnit()} per dimension, 10,000 {getAreaUnit()} total
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {partitionFields.map(({ key, label, lengthKey, widthKey, areaValue }) => (
                <PartitionLengthWidthInput
                  key={key}
                  label={label}
                  lengthField={lengthKey}
                  widthField={widthKey}
                  areaField={`${key}Area`}
                  lengthValue={values[lengthKey] || 0}
                  widthValue={values[widthKey] || 0}
                  areaValue={areaValue}
                  onLengthChange={(value) => onValueChange(lengthKey, value)}
                  onWidthChange={(value) => onValueChange(widthKey, value)}
                  lengthError={errors[lengthKey]?.message}
                  widthError={errors[widthKey]?.message}
                  unitSystem={unitSystem}
                />
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

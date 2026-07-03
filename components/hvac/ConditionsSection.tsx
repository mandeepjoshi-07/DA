'use client';

import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { BaseInput } from './BaseInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Thermometer, Sun, Snowflake, CloudRain } from 'lucide-react';
import { UnitSystem } from '@/lib/constants/preferences';

interface ConditionsSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: Partial<HvacFormData>;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
  validationErrors?: (field: keyof HvacFormData) => { field: string; message: string; type: string } | undefined;
  unitSystem?: UnitSystem;
}

export const ConditionsSection: React.FC<ConditionsSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
  validationErrors,
  unitSystem,
}) => {
  const tempUnit = unitSystem === UnitSystem.SI ? '°C' : '°F'
  const grainUnit = unitSystem === UnitSystem.SI ? 'g/kg' : 'gr/lb'
  // Calculate differences for each season
  const summerDbDiff = (values.outside || 0) - (values.room || 0);
  const summerWbDiff = (values.outsideWb || 0) - (values.roomWb || 0);
  const summerRhDiff = (values.outsideRh || 0) - (values.roomRh || 0);
  const summerDpDiff = (values.outsideDp || 0) - (values.roomDp || 0);
  const summerGrDiff = (values.outsideGr || 0) - (values.roomGr || 0);

  const winterDbDiff = (values.outsideWinterDb || 0) - (values.roomWinterDb || 0);
  const winterWbDiff = (values.outsideWinterWb || 0) - (values.roomWinterWb || 0);
  const winterRhDiff = (values.outsideWinterRh || 0) - (values.roomWinterRh || 0);
  const winterDpDiff = (values.outsideWinterDp || 0) - (values.roomWinterDp || 0);
  const winterGrDiff = (values.outsideWinterGr || 0) - (values.roomWinterGr || 0);

  const monsoonDbDiff = (values.outsideMonsoonDb || 0) - (values.roomMonsoonDb || 0);
  const monsoonWbDiff = (values.outsideMonsoonWb || 0) - (values.roomMonsoonWb || 0);
  const monsoonRhDiff = (values.outsideMonsoonRh || 0) - (values.roomMonsoonRh || 0);
  const monsoonDpDiff = (values.outsideMonsoonDp || 0) - (values.roomMonsoonDp || 0);
  const monsoonGrDiff = (values.outsideMonsoonGr || 0) - (values.roomMonsoonGr || 0);

  // Update difference values in the form (only when values actually change)
  React.useEffect(() => {
    const currentSummerDbDiff = (values.outside || 0) - (values.room || 0);
    const currentSummerWbDiff = (values.outsideWb || 0) - (values.roomWb || 0);
    const currentSummerRhDiff = (values.outsideRh || 0) - (values.roomRh || 0);
    const currentSummerDpDiff = (values.outsideDp || 0) - (values.roomDp || 0);
    const currentSummerGrDiff = (values.outsideGr || 0) - (values.roomGr || 0);

    if (currentSummerDbDiff !== summerDbDiff) onValueChange('summerDbDiff', currentSummerDbDiff.toString());
    if (currentSummerWbDiff !== summerWbDiff) onValueChange('summerWbDiff', currentSummerWbDiff.toString());
    if (currentSummerRhDiff !== summerRhDiff) onValueChange('summerRhDiff', currentSummerRhDiff.toString());
    if (currentSummerDpDiff !== summerDpDiff) onValueChange('summerDpDiff', currentSummerDpDiff.toString());
    if (currentSummerGrDiff !== summerGrDiff) onValueChange('summerGrDiff', currentSummerGrDiff.toString());
  }, [values.outside, values.room, values.outsideWb, values.roomWb, values.outsideRh, values.roomRh, values.outsideDp, values.roomDp, values.outsideGr, values.roomGr]);

  React.useEffect(() => {
    const currentWinterDbDiff = (values.outsideWinterDb || 0) - (values.roomWinterDb || 0);
    const currentWinterWbDiff = (values.outsideWinterWb || 0) - (values.roomWinterWb || 0);
    const currentWinterRhDiff = (values.outsideWinterRh || 0) - (values.roomWinterRh || 0);
    const currentWinterDpDiff = (values.outsideWinterDp || 0) - (values.roomWinterDp || 0);
    const currentWinterGrDiff = (values.outsideWinterGr || 0) - (values.roomWinterGr || 0);

    if (currentWinterDbDiff !== winterDbDiff) onValueChange('winterDbDiff', currentWinterDbDiff.toString());
    if (currentWinterWbDiff !== winterWbDiff) onValueChange('winterWbDiff', currentWinterWbDiff.toString());
    if (currentWinterRhDiff !== winterRhDiff) onValueChange('winterRhDiff', currentWinterRhDiff.toString());
    if (currentWinterDpDiff !== winterDpDiff) onValueChange('winterDpDiff', currentWinterDpDiff.toString());
    if (currentWinterGrDiff !== winterGrDiff) onValueChange('winterGrDiff', currentWinterGrDiff.toString());
  }, [values.outsideWinterDb, values.roomWinterDb, values.outsideWinterWb, values.roomWinterWb, values.outsideWinterRh, values.roomWinterRh, values.outsideWinterDp, values.roomWinterDp, values.outsideWinterGr, values.roomWinterGr]);

  React.useEffect(() => {
    const currentMonsoonDbDiff = (values.outsideMonsoonDb || 0) - (values.roomMonsoonDb || 0);
    const currentMonsoonWbDiff = (values.outsideMonsoonWb || 0) - (values.roomMonsoonWb || 0);
    const currentMonsoonRhDiff = (values.outsideMonsoonRh || 0) - (values.roomMonsoonRh || 0);
    const currentMonsoonDpDiff = (values.outsideMonsoonDp || 0) - (values.roomMonsoonDp || 0);
    const currentMonsoonGrDiff = (values.outsideMonsoonGr || 0) - (values.roomMonsoonGr || 0);

    if (currentMonsoonDbDiff !== monsoonDbDiff) onValueChange('monsoonDbDiff', currentMonsoonDbDiff.toString());
    if (currentMonsoonWbDiff !== monsoonWbDiff) onValueChange('monsoonWbDiff', currentMonsoonWbDiff.toString());
    if (currentMonsoonRhDiff !== monsoonRhDiff) onValueChange('monsoonRhDiff', currentMonsoonRhDiff.toString());
    if (currentMonsoonDpDiff !== monsoonDpDiff) onValueChange('monsoonDpDiff', currentMonsoonDpDiff.toString());
    if (currentMonsoonGrDiff !== monsoonGrDiff) onValueChange('monsoonGrDiff', currentMonsoonGrDiff.toString());
  }, [values.outsideMonsoonDb, values.roomMonsoonDb, values.outsideMonsoonWb, values.roomMonsoonWb, values.outsideMonsoonRh, values.roomMonsoonRh, values.outsideMonsoonDp, values.roomMonsoonDp, values.outsideMonsoonGr, values.roomMonsoonGr]);

  // Dynamic linkage: Update Monsoon Room values based on Summer values
  React.useEffect(() => {
    const summerDb = values.room || 0;
    const summerDp = values.roomDp || 0;
    const summerGr = values.roomGr || 0;

    // Update Monsoon Room values to match Summer values
    if (values.roomMonsoonDb !== summerDb) {
      onValueChange('roomMonsoonDb', summerDb.toString());
    }
    if (values.roomMonsoonWb !== summerDp) {
      onValueChange('roomMonsoonWb', summerDp.toString());
    }
    if (values.roomMonsoonGr !== summerGr) {
      onValueChange('roomMonsoonGr', summerGr.toString());
    }
  }, [values.room, values.roomDp, values.roomGr, onValueChange]);

  // Dynamic linkage: Update Winter Room values based on Summer values
  React.useEffect(() => {
    const summerDb = values.room || 0;

    // Update Winter Room DB to match Summer DB
    if (values.roomWinterDb !== summerDb) {
      onValueChange('roomWinterDb', summerDb.toString());
    }
    // Winter RH stays fixed at 30
    if (values.roomWinterRh !== 30) {
      onValueChange('roomWinterRh', '30');
    }
  }, [values.room, onValueChange]);
  return (
    <div className="space-y-6">
      {/* Summer Conditions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sun className="h-5 w-5 text-orange-600" />
            Summer Conditions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Header Row */}
            <div className="grid grid-cols-3 gap-4 items-center">
              <div className="text-sm font-medium text-gray-700 dark:text-muted-foreground text-center">Outside</div>
              <div className="text-sm font-medium text-gray-700 dark:text-muted-foreground text-center">Room</div>
              <div className="text-sm font-medium text-gray-700 dark:text-muted-foreground text-center">Difference (Outside - Room)</div>
            </div>

            {/* DB Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="DB"
                name="outside"
                value={values.outside || ''}
                onChange={(value) => onValueChange('outside', value)}
                error={validationErrors?.('outside')?.message || errors.outside?.message}
                type="number"
                unit={tempUnit}
                required={true}
                placeholder="0.00"
              />
              <BaseInput
                label="DB"
                name="room"
                value={values.room || ''}
                onChange={(value) => onValueChange('room', value)}
                error={validationErrors?.('room')?.message || errors.room?.message}
                type="number"
                unit={tempUnit}
                required={true}
                placeholder="0.00"
              />
              <BaseInput
                label="DB Difference"
                name="summerDbDiff"
                value={summerDbDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('summerDbDiff')?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* WB Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="WB"
                name="outsideWb"
                value={values.outsideWb || ''}
                onChange={(value) => onValueChange('outsideWb', value)}
                error={validationErrors?.('outsideWb')?.message || errors.outsideWb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="WB"
                name="roomWb"
                value={values.roomWb || ''}
                onChange={(value) => onValueChange('roomWb', value)}
                error={validationErrors?.('roomWb')?.message || errors.roomWb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="WB Difference"
                name="summerWbDiff"
                value={summerWbDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('summerWbDiff')?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* RH Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="RH"
                name="outsideRh"
                value={values.outsideRh || ''}
                onChange={(value) => onValueChange('outsideRh', value)}
                error={validationErrors?.('outsideRh')?.message || errors.outsideRh?.message}
                type="number"
                unit="%"
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="RH"
                name="roomRh"
                value={values.roomRh || ''}
                onChange={(value) => onValueChange('roomRh', value)}
                error={validationErrors?.('roomRh')?.message || errors.roomRh?.message}
                type="number"
                unit="%"
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="RH Difference"
                name="summerRhDiff"
                value={summerRhDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('summerRhDiff')?.message}
                type="number"
                unit="%"
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* DP Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="DP"
                name="outsideDp"
                value={values.outsideDp || ''}
                onChange={(value) => onValueChange('outsideDp', value)}
                error={validationErrors?.('outsideDp')?.message || errors.outsideDp?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DP"
                name="roomDp"
                value={values.roomDp || ''}
                onChange={(value) => onValueChange('roomDp', value)}
                error={validationErrors?.('roomDp')?.message || errors.roomDp?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DP Difference"
                name="summerDpDiff"
                value={summerDpDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('summerDpDiff')?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* GR Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="GR"
                name="outsideGr"
                value={values.outsideGr || ''}
                onChange={(value) => onValueChange('outsideGr', value)}
                error={validationErrors?.('outsideGr')?.message || errors.outsideGr?.message}
                type="number"
                unit={grainUnit}
                required={true}
                placeholder="0.00"
              />
              <BaseInput
                label="GR"
                name="roomGr"
                value={values.roomGr || ''}
                onChange={(value) => onValueChange('roomGr', value)}
                error={validationErrors?.('roomGr')?.message || errors.roomGr?.message}
                type="number"
                unit={grainUnit}
                required={true}
                placeholder="0.00"
              />
              <BaseInput
                label="GR Difference"
                name="summerGrDiff"
                value={summerGrDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('summerGrDiff')?.message}
                type="number"
                unit={grainUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Winter Conditions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Snowflake className="h-5 w-5 text-blue-600" />
            Winter Conditions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Header Row */}
            <div className="grid grid-cols-3 gap-4 items-center">
              <div className="text-sm font-medium text-gray-700 dark:text-muted-foreground text-center">Outside</div>
              <div className="text-sm font-medium text-gray-700 dark:text-muted-foreground text-center">Room</div>
              <div className="text-sm font-medium text-gray-700 dark:text-muted-foreground text-center">Difference (Outside - Room)</div>
            </div>

            {/* DB Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="DB"
                name="outsideWinterDb"
                value={values.outsideWinterDb || ''}
                onChange={(value) => onValueChange('outsideWinterDb', value)}
                error={validationErrors?.('outsideWinterDb')?.message || errors.outsideWinterDb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DB"
                name="roomWinterDb"
                value={values.roomWinterDb || ''}
                onChange={(value) => onValueChange('roomWinterDb', value)}
                error={validationErrors?.('roomWinterDb')?.message || errors.roomWinterDb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DB Difference"
                name="winterDbDiff"
                value={winterDbDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('winterDbDiff')?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* WB Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="WB"
                name="outsideWinterWb"
                value={values.outsideWinterWb || ''}
                onChange={(value) => onValueChange('outsideWinterWb', value)}
                error={validationErrors?.('outsideWinterWb')?.message || errors.outsideWinterWb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="WB"
                name="roomWinterWb"
                value={values.roomWinterWb || ''}
                onChange={(value) => onValueChange('roomWinterWb', value)}
                error={validationErrors?.('roomWinterWb')?.message || errors.roomWinterWb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="WB Difference"
                name="winterWbDiff"
                value={winterWbDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('winterWbDiff')?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* RH Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="RH"
                name="outsideWinterRh"
                value={values.outsideWinterRh || ''}
                onChange={(value) => onValueChange('outsideWinterRh', value)}
                error={validationErrors?.('outsideWinterRh')?.message || errors.outsideWinterRh?.message}
                type="number"
                unit="%"
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="RH"
                name="roomWinterRh"
                value={values.roomWinterRh || ''}
                onChange={(value) => onValueChange('roomWinterRh', value)}
                error={validationErrors?.('roomWinterRh')?.message || errors.roomWinterRh?.message}
                type="number"
                unit="%"
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="RH Difference"
                name="winterRhDiff"
                value={winterRhDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('winterRhDiff')?.message}
                type="number"
                unit="%"
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* DP Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="DP"
                name="outsideWinterDp"
                value={values.outsideWinterDp || ''}
                onChange={(value) => onValueChange('outsideWinterDp', value)}
                error={validationErrors?.('outsideWinterDp')?.message || errors.outsideWinterDp?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DP"
                name="roomWinterDp"
                value={values.roomWinterDp || ''}
                onChange={(value) => onValueChange('roomWinterDp', value)}
                error={validationErrors?.('roomWinterDp')?.message || errors.roomWinterDp?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DP Difference"
                name="winterDpDiff"
                value={winterDpDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('winterDpDiff')?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* GR Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="GR"
                name="outsideWinterGr"
                value={values.outsideWinterGr || ''}
                onChange={(value) => onValueChange('outsideWinterGr', value)}
                error={validationErrors?.('outsideWinterGr')?.message || errors.outsideWinterGr?.message}
                type="number"
                unit={grainUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="GR"
                name="roomWinterGr"
                value={values.roomWinterGr || ''}
                onChange={(value) => onValueChange('roomWinterGr', value)}
                error={validationErrors?.('roomWinterGr')?.message || errors.roomWinterGr?.message}
                type="number"
                unit={grainUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="GR Difference"
                name="winterGrDiff"
                value={winterGrDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('winterGrDiff')?.message}
                type="number"
                unit={grainUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Monsoon Conditions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CloudRain className="h-5 w-5 text-green-600" />
            Monsoon Conditions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Header Row */}
            <div className="grid grid-cols-3 gap-4 items-center">
              <div className="text-sm font-medium text-gray-700 dark:text-muted-foreground text-center">Outside</div>
              <div className="text-sm font-medium text-gray-700 dark:text-muted-foreground text-center">Room</div>
              <div className="text-sm font-medium text-gray-700 dark:text-muted-foreground text-center">Difference (Outside - Room)</div>
            </div>

            {/* DB Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="DB"
                name="outsideMonsoonDb"
                value={values.outsideMonsoonDb || ''}
                onChange={(value) => onValueChange('outsideMonsoonDb', value)}
                error={validationErrors?.('outsideMonsoonDb')?.message || errors.outsideMonsoonDb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DB"
                name="roomMonsoonDb"
                value={values.roomMonsoonDb || ''}
                onChange={(value) => onValueChange('roomMonsoonDb', value)}
                error={validationErrors?.('roomMonsoonDb')?.message || errors.roomMonsoonDb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DB Difference"
                name="monsoonDbDiff"
                value={monsoonDbDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('monsoonDbDiff')?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* WB Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="WB"
                name="outsideMonsoonWb"
                value={values.outsideMonsoonWb || ''}
                onChange={(value) => onValueChange('outsideMonsoonWb', value)}
                error={validationErrors?.('outsideMonsoonWb')?.message || errors.outsideMonsoonWb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="WB"
                name="roomMonsoonWb"
                value={values.roomMonsoonWb || ''}
                onChange={(value) => onValueChange('roomMonsoonWb', value)}
                error={validationErrors?.('roomMonsoonWb')?.message || errors.roomMonsoonWb?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="WB Difference"
                name="monsoonWbDiff"
                value={monsoonWbDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('monsoonWbDiff')?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* RH Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="RH"
                name="outsideMonsoonRh"
                value={values.outsideMonsoonRh || ''}
                onChange={(value) => onValueChange('outsideMonsoonRh', value)}
                error={validationErrors?.('outsideMonsoonRh')?.message || errors.outsideMonsoonRh?.message}
                type="number"
                unit="%"
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="RH"
                name="roomMonsoonRh"
                value={values.roomMonsoonRh || ''}
                onChange={(value) => onValueChange('roomMonsoonRh', value)}
                error={validationErrors?.('roomMonsoonRh')?.message || errors.roomMonsoonRh?.message}
                type="number"
                unit="%"
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="RH Difference"
                name="monsoonRhDiff"
                value={monsoonRhDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('monsoonRhDiff')?.message}
                type="number"
                unit="%"
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* DP Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="DP"
                name="outsideMonsoonDp"
                value={values.outsideMonsoonDp || ''}
                onChange={(value) => onValueChange('outsideMonsoonDp', value)}
                error={validationErrors?.('outsideMonsoonDp')?.message || errors.outsideMonsoonDp?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DP"
                name="roomMonsoonDp"
                value={values.roomMonsoonDp || ''}
                onChange={(value) => onValueChange('roomMonsoonDp', value)}
                error={validationErrors?.('roomMonsoonDp')?.message || errors.roomMonsoonDp?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="DP Difference"
                name="monsoonDpDiff"
                value={monsoonDpDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('monsoonDpDiff')?.message}
                type="number"
                unit={tempUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>

            {/* GR Row */}
            <div className="grid grid-cols-3 gap-4">
              <BaseInput
                label="GR"
                name="outsideMonsoonGr"
                value={values.outsideMonsoonGr || ''}
                onChange={(value) => onValueChange('outsideMonsoonGr', value)}
                error={validationErrors?.('outsideMonsoonGr')?.message || errors.outsideMonsoonGr?.message}
                type="number"
                unit={grainUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="GR"
                name="roomMonsoonGr"
                value={values.roomMonsoonGr || ''}
                onChange={(value) => onValueChange('roomMonsoonGr', value)}
                error={validationErrors?.('roomMonsoonGr')?.message || errors.roomMonsoonGr?.message}
                type="number"
                unit={grainUnit}
                required={false}
                placeholder="0.00"
              />
              <BaseInput
                label="GR Difference"
                name="monsoonGrDiff"
                value={monsoonGrDiff}
                onChange={() => {}} // Read-only
                error={validationErrors?.('monsoonGrDiff')?.message}
                type="number"
                unit={grainUnit}
                required={false}
                placeholder="0.00"
                disabled={true}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

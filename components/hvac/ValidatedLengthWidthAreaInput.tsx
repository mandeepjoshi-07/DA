'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ValidationTooltip, ErrorIndicator } from '@/components/ui/validation-tooltip';
import { cn } from '@/lib/utils';
import { UnitSystem } from '@/lib/constants/preferences';
import { getAreaUnitLabel, getLengthUnitLabel } from '@/lib/utils/unit-utils';

interface ValidatedLengthWidthAreaInputProps {
  label: string;
  lengthField: string;
  widthField: string;
  areaField: string;
  lengthValue: number;
  widthValue: number;
  areaValue: number;
  onLengthChange: (value: string) => void;
  onWidthChange: (value: string) => void;
  lengthError?: string;
  widthError?: string;
  areaError?: string;
  className?: string;
  showTooltips?: boolean;
  unitSystem?: UnitSystem;
}

export const ValidatedLengthWidthAreaInput: React.FC<ValidatedLengthWidthAreaInputProps> = ({
  label,
  lengthField,
  widthField,
  areaField,
  lengthValue,
  widthValue,
  areaValue,
  onLengthChange,
  onWidthChange,
  lengthError,
  widthError,
  areaError,
  className,
  showTooltips = true,
  unitSystem = UnitSystem.IMPERIAL,
}) => {
  const getLengthUnit = () => getLengthUnitLabel(unitSystem);
  const getAreaUnit = () => getAreaUnitLabel(unitSystem);
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const allowedKeys = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', 'Backspace', 'Tab', 'Enter', 'ArrowLeft', 'ArrowRight', 'Delete'];
    
    // Allow only numeric characters, backspace, tab, enter, and a single decimal point
    if (!allowedKeys.includes(e.key) || (e.key === '.' && e.currentTarget.value.includes('.'))) {
      e.preventDefault();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>, onChange: (value: string) => void) => {
    const newValue = e.target.value;
    
    // Validate decimal places (max 2 decimal places)
    const regex = /^\d*\.?\d{0,2}$/;
    if (!regex.test(newValue) && newValue !== '') {
      return;
    }
    
    onChange(newValue);
  };

  const renderInput = (field: string, value: number, onChange: (value: string) => void, error?: string, label: string, isDisabled = false) => {
    const inputElement = (
      <div className="space-y-1">
        <Label htmlFor={field} className="text-xs text-gray-500 dark:text-muted-foreground">
          {label}
        </Label>
        <div className="relative">
          <Input
            id={field}
            name={field}
            type="number"
            value={value || ''}
            onChange={(e) => handleChange(e, onChange)}
            onKeyDown={handleKeyDown}
            placeholder="0.00"
            disabled={isDisabled}
            className={cn(
              'w-full text-sm pr-6',
              error && 'border-red-500 focus:border-red-500 focus:ring-red-500',
              isDisabled && 'bg-gray-50 dark:bg-muted/30 cursor-not-allowed'
            )}
          />
          {error && <ErrorIndicator className="absolute right-2 top-1/2 -translate-y-1/2" />}
        </div>
        {error && !showTooltips && (
          <p className="text-xs text-red-500">{error}</p>
        )}
      </div>
    );

    if (showTooltips && error) {
      return (
        <ValidationTooltip error={error}>
          {inputElement}
        </ValidationTooltip>
      );
    }

    return inputElement;
  };

  return (
    <div className={cn('space-y-3', className)}>
      <Label className="text-sm font-medium text-gray-700 dark:text-foreground">
        {label}
      </Label>
      
      <div className="grid grid-cols-3 gap-3">
        {/* Length Input */}
        {renderInput(
          lengthField,
          lengthValue,
          onLengthChange,
          lengthError,
          `Length (${getLengthUnit()})`
        )}

        {/* Width Input */}
        {renderInput(
          widthField,
          widthValue,
          onWidthChange,
          widthError,
          `Width (${getLengthUnit()})`
        )}

        {/* Area Input (Read-only) */}
        {renderInput(
          areaField,
          areaValue,
          () => {}, // No-op for disabled input
          areaError,
          `Area (${getAreaUnit()})`,
          true // Disabled
        )}
      </div>
    </div>
  );
};

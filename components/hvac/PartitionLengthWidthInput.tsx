'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { UnitSystem } from '@/lib/constants/preferences';
import { getAreaUnitLabel, getLengthUnitLabel } from '@/lib/utils/unit-utils';

interface PartitionLengthWidthInputProps {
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
  unitSystem?: UnitSystem;
}

export const PartitionLengthWidthInput: React.FC<PartitionLengthWidthInputProps> = ({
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

  return (
    <div className={cn('space-y-3', className)}>
      <Label className="text-sm font-medium text-gray-700 dark:text-foreground">
        {label}
      </Label>
      
      <div className="grid grid-cols-3 gap-3">
        {/* Length Input */}
        <div className="space-y-1">
          <Label htmlFor={lengthField} className="text-xs text-gray-500 dark:text-muted-foreground">
            Length ({getLengthUnit()})
          </Label>
          <Input
            id={lengthField}
            name={lengthField}
            type="number"
            value={lengthValue || ''}
            onChange={(e) => handleChange(e, onLengthChange)}
            onKeyDown={handleKeyDown}
            placeholder="0.00"
            className={cn(
              'w-full text-sm',
              lengthError && 'border-red-500 focus:border-red-500'
            )}
          />
          {lengthError && (
            <p className="text-xs text-red-500">{lengthError}</p>
          )}
        </div>

        {/* Width Input */}
        <div className="space-y-1">
          <Label htmlFor={widthField} className="text-xs text-gray-500 dark:text-muted-foreground">
            Width ({getLengthUnit()})
          </Label>
          <Input
            id={widthField}
            name={widthField}
            type="number"
            value={widthValue || ''}
            onChange={(e) => handleChange(e, onWidthChange)}
            onKeyDown={handleKeyDown}
            placeholder="0.00"
            className={cn(
              'w-full text-sm',
              widthError && 'border-red-500 focus:border-red-500'
            )}
          />
          {widthError && (
            <p className="text-xs text-red-500">{widthError}</p>
          )}
        </div>

        {/* Area Input (Read-only) */}
        <div className="space-y-1">
          <Label htmlFor={areaField} className="text-xs text-gray-500 dark:text-muted-foreground">
            Area ({getAreaUnit()})
          </Label>
          <Input
            id={areaField}
            name={areaField}
            type="number"
            value={areaValue || ''}
            readOnly
            disabled
            className={cn(
              'w-full text-sm bg-gray-50 dark:bg-muted/30 cursor-not-allowed',
              areaError && 'border-red-500'
            )}
          />
          {areaError && (
            <p className="text-xs text-red-500">{areaError}</p>
          )}
        </div>
      </div>
    </div>
  );
};

'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ValidationTooltip, ErrorIndicator } from '@/components/ui/validation-tooltip';
import { cn } from '@/lib/utils';

interface ValidatedBaseInputProps {
  label: string;
  name: string;
  value: string | number;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  type?: 'text' | 'number';
  placeholder?: string;
  unit?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  allowDecimals?: boolean;
  maxDecimalPlaces?: number;
  className?: string;
  inputClassName?: string;
  showTooltip?: boolean;
}

export const ValidatedBaseInput: React.FC<ValidatedBaseInputProps> = ({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  type = 'text',
  placeholder,
  unit,
  required = false,
  disabled = false,
  readOnly = false,
  allowDecimals = true,
  maxDecimalPlaces = 2,
  className,
  inputClassName,
  showTooltip = true,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (type === 'number') {
      const inputValue = e.currentTarget.value;
      const allowedKeys = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', 'Backspace', 'Tab', 'Enter', 'ArrowLeft', 'ArrowRight', 'Delete'];
      
      // Allow only numeric characters, backspace, tab, enter, and a single decimal point
      if (!allowedKeys.includes(e.key) || (e.key === '.' && inputValue.includes('.'))) {
        e.preventDefault();
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    
    if (type === 'number') {
      // Validate decimal places
      if (allowDecimals) {
        const regex = new RegExp(`^\\d*\\.?\\d{0,${maxDecimalPlaces}}$`);
        if (!regex.test(newValue) && newValue !== '') {
          return;
        }
      } else {
        // Integer only
        if (!/^\d*$/.test(newValue)) {
          return;
        }
      }
    }
    
    onChange(newValue);
  };

  const inputElement = (
    <div className={cn('space-y-2', className)}>
      <Label htmlFor={name} className="text-sm font-medium">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
        {unit && <span className="text-gray-500 dark:text-muted-foreground ml-1">({unit})</span>}
      </Label>
      <div className="relative">
        <Input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={handleChange}
          onBlur={onBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          className={cn(
            'w-full pr-8',
            error && 'border-red-500 focus:border-red-500 focus:ring-red-500',
            readOnly && 'bg-gray-50 dark:bg-muted/30 cursor-not-allowed',
            inputClassName
          )}
        />
        {error && <ErrorIndicator className="absolute right-2 top-1/2 -translate-y-1/2" />}
      </div>
      {error && !showTooltip && (
        <p className="text-sm text-red-500">{error}</p>
      )}
    </div>
  );

  if (showTooltip && error) {
    return (
      <ValidationTooltip error={error}>
        {inputElement}
      </ValidationTooltip>
    );
  }

  return inputElement;
};

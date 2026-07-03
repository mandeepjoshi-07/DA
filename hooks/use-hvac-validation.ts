'use client';

import { useState, useCallback } from 'react';
import { HvacFormData } from '@/types/hvac-calculator';
import { UnitSystem } from '@/lib/constants/preferences';
import { sqftToSqm, ftToM } from '@/lib/utils/unit-utils';
import { VALIDATION_LIMITS } from '@/lib/constants/hvac-constants';

export interface ValidationError {
  field: string;
  message: string;
  type: 'required' | 'invalid' | 'range' | 'format';
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  getFieldError: (field: keyof HvacFormData) => ValidationError | undefined;
  hasErrors: boolean;
}

export const useHvacValidation = (unitSystem?: UnitSystem) => {
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const system = unitSystem || UnitSystem.IMPERIAL; // Default to Imperial for backward compatibility

  // Get validation limits based on unit system (all driven from VALIDATION_LIMITS in hvac-constants.ts)
  const maxArea      = system === UnitSystem.SI ? sqftToSqm(VALIDATION_LIMITS.MAX_AREA)      : VALIDATION_LIMITS.MAX_AREA;
  const maxDimension = system === UnitSystem.SI ? ftToM(VALIDATION_LIMITS.MAX_DIMENSION)     : VALIDATION_LIMITS.MAX_DIMENSION;
  const maxHeight    = system === UnitSystem.SI ? ftToM(VALIDATION_LIMITS.MAX_HEIGHT)        : VALIDATION_LIMITS.MAX_HEIGHT;

  const validateField = useCallback((field: keyof HvacFormData, value: any): ValidationError | null => {
    // Required field validation
    const requiredFields: (keyof HvacFormData)[] = [
      'projectName', 'space_name', 'size_sqrft', 'height', 'date', 'occupancy', 'lighting'
    ];

    // Check required string fields
    if (requiredFields.includes(field) && ['projectName', 'space_name', 'date'].includes(field) && (!value || value === '')) {
      return {
        field: field as string,
        message: getFieldLabel(field) + ' is required',
        type: 'required'
      };
    }

    // Check required numeric fields (must be > 0)
    if (requiredFields.includes(field) && ['occupancy', 'lighting'].includes(field)) {
      // Check if value is missing or empty
      if (value === undefined || value === null || value === '') {
        return {
          field: field as string,
          message: getFieldLabel(field) + ' is required and must be greater than 0',
          type: 'required'
        };
      }
      // Check if value is a valid number and greater than 0
      const numValue = Number(value);
      if (isNaN(numValue) || numValue <= 0) {
        return {
          field: field as string,
          message: getFieldLabel(field) + ' is required and must be greater than 0',
          type: 'required'
        };
      }
    }

    // Check other required numeric fields (size_sqrft, height)
    if (requiredFields.includes(field) && ['size_sqrft', 'height'].includes(field) && (!value || value === '' || Number(value) <= 0)) {
      return {
        field: field as string,
        message: getFieldLabel(field) + ' is required',
        type: 'required'
      };
    }

    // Numeric field validation
    const numericFields: (keyof HvacFormData)[] = [
      'size_sqrft', 'size_cuft', 'height', 'area_width', 'area_length',
      'nGlass', 'neGlass', 'eGlass', 'seGlass', 'sGlass', 'swGlass', 'wGlass', 'nwGlass', 'skyLight',
      'nTransGainWallGlass', 'neTransGainWallGlass', 'eTransGainWallGlass', 'seTransGainWallGlass',
      'sTransGainWallGlass', 'swTransGainWallGlass', 'wTransGainWallGlass', 'nwTransGainWallGlass',
      'roofSun', 'roofShaded', 'partition',
      'outside', 'room', 'outsideWb', 'roomWb', 'outsideRh', 'roomRh',
      'outsideDp', 'roomDp', 'outsideGr', 'roomGr',
      'occupancy', 'lighting', 'eqLoad', 'sensibleHeat', 'latentHeat',
      'freshAir', 'AirChange', 'selected', 'indicated'
    ];

    if (numericFields.includes(field) && value !== undefined && value !== null && value !== '') {
      const numValue = Number(value);
      if (isNaN(numValue)) {
        return {
          field: field as string,
          message: getFieldLabel(field) + ' must be a valid number',
          type: 'invalid'
        };
      }

      if (numValue < 0) {
        return {
          field: field as string,
          message: getFieldLabel(field) + ' must be a positive number',
          type: 'range'
        };
      }

      // Specific range validations
      if (field === 'height' && numValue > maxHeight) {
        return {
          field: field as string,
          message: `Height cannot exceed ${maxHeight.toFixed(0)} ${system === UnitSystem.SI ? 'm' : 'ft'}`,
          type: 'range'
        };
      }

      if (field === 'size_sqrft' && numValue > maxArea) {
        return {
          field: field as string,
          message: `Area cannot exceed ${maxArea.toFixed(0)} ${system === UnitSystem.SI ? 'sqm' : 'sq ft'}`,
          type: 'range'
        };
      }

      if (field === 'occupancy' && numValue > VALIDATION_LIMITS.MAX_OCCUPANCY) {
        return {
          field: field as string,
          message: `Occupancy cannot exceed ${VALIDATION_LIMITS.MAX_OCCUPANCY.toLocaleString()} people`,
          type: 'range'
        };
      }

      if (field === 'lighting' && numValue > VALIDATION_LIMITS.MAX_LIGHTING) {
        return {
          field: field as string,
          message: `Lighting load cannot exceed ${VALIDATION_LIMITS.MAX_LIGHTING} W/${system === UnitSystem.SI ? 'sqm' : 'sq ft'}`,
          type: 'range'
        };
      }

      if (field === 'eqLoad' && numValue > VALIDATION_LIMITS.MAX_EQUIPMENT_LOAD) {
        return {
          field: field as string,
          message: `Equipment load cannot exceed ${VALIDATION_LIMITS.MAX_EQUIPMENT_LOAD.toLocaleString()} kW`,
          type: 'range'
        };
      }

      if (field === 'freshAir' && numValue > VALIDATION_LIMITS.MAX_FRESH_AIR) {
        return {
          field: field as string,
          message: `Fresh air cannot exceed ${VALIDATION_LIMITS.MAX_FRESH_AIR} CFM/person`,
          type: 'range'
        };
      }

      if (field === 'AirChange' && numValue > VALIDATION_LIMITS.MAX_AIR_CHANGE) {
        return {
          field: field as string,
          message: `Air changes cannot exceed ${VALIDATION_LIMITS.MAX_AIR_CHANGE} ACH`,
          type: 'range'
        };
      }

      // Partition area validation
      if (field === 'partition' && numValue > maxArea) {
        return {
          field: field as string,
          message: `Partition area cannot exceed ${maxArea.toFixed(0)} ${system === UnitSystem.SI ? 'sqm' : 'sq ft'}`,
          type: 'range'
        };
      }

      // Partition dimension validations
      const partitionDimensionFields = [
        'partitionNorthLength', 'partitionNorthWidth',
        'partitionSouthLength', 'partitionSouthWidth', 
        'partitionEastLength', 'partitionEastWidth',
        'partitionWestLength', 'partitionWestWidth'
      ];

      if (partitionDimensionFields.includes(field) && numValue > maxDimension) {
        return {
          field: field as string,
          message: `${getFieldLabel(field)} cannot exceed ${maxDimension.toFixed(0)} ${system === UnitSystem.SI ? 'm' : 'ft'}`,
          type: 'range'
        };
      }
    }

    // String field validation
    if (field === 'projectName' && value && value.length > 100) {
      return {
        field: field as string,
        message: 'Project name cannot exceed 100 characters',
        type: 'range'
      };
    }

    if (field === 'space_name' && value && value.length > 100) {
      return {
        field: field as string,
        message: 'Space name cannot exceed 100 characters',
        type: 'range'
      };
    }

    // Date validation
    if (field === 'date' && value) {
      const date = new Date(value);
      if (isNaN(date.getTime())) {
        return {
          field: field as string,
          message: 'Please enter a valid date',
          type: 'format'
        };
      }
    }

    return null;
  }, [system, maxArea, maxDimension, maxHeight]);

  const validateForm = useCallback((data: Partial<HvacFormData>): ValidationResult => {
    const newErrors: ValidationError[] = [];

    // Validate all fields
    Object.entries(data).forEach(([field, value]) => {
      const error = validateField(field as keyof HvacFormData, value);
      if (error) {
        newErrors.push(error);
      }
    });

    setErrors(newErrors);

    return {
      isValid: newErrors.length === 0,
      errors: newErrors,
      getFieldError: (field: keyof HvacFormData) => 
        newErrors.find(error => error.field === field),
      hasErrors: newErrors.length > 0
    };
  }, [validateField, system]);

  const clearErrors = useCallback(() => {
    setErrors([]);
  }, []);

  const clearFieldError = useCallback((field: keyof HvacFormData) => {
    setErrors(prev => prev.filter(error => error.field !== field));
  }, []);

  return {
    errors,
    validateForm,
    validateField,
    clearErrors,
    clearFieldError,
    getFieldError: (field: keyof HvacFormData) => 
      errors.find(error => error.field === field)
  };
};

// Helper function to get user-friendly field labels
const getFieldLabel = (field: keyof HvacFormData): string => {
  const labels: Record<string, string> = {
    projectName: 'Project Name',
    space_name: 'Space Name',
    size_sqrft: 'Area',
    size_cuft: 'Volume',
    height: 'Height',
    date: 'Date',
    rev: 'Revision',
    area_width: 'Width',
    area_length: 'Length',
    nGlass: 'North Glass',
    neGlass: 'Northeast Glass',
    eGlass: 'East Glass',
    seGlass: 'Southeast Glass',
    sGlass: 'South Glass',
    swGlass: 'Southwest Glass',
    wGlass: 'West Glass',
    nwGlass: 'Northwest Glass',
    skyLight: 'Sky Light',
    nTransGainWallGlass: 'North Wall Glass',
    neTransGainWallGlass: 'Northeast Wall Glass',
    eTransGainWallGlass: 'East Wall Glass',
    seTransGainWallGlass: 'Southeast Wall Glass',
    sTransGainWallGlass: 'South Wall Glass',
    swTransGainWallGlass: 'Southwest Wall Glass',
    wTransGainWallGlass: 'West Wall Glass',
    nwTransGainWallGlass: 'Northwest Wall Glass',
    roofSun: 'Roof Sun',
    roofShaded: 'Roof Shaded',
    partition: 'Partition Area',
    partitionNorthLength: 'North Partition Length',
    partitionNorthWidth: 'North Partition Width',
    partitionSouthLength: 'South Partition Length',
    partitionSouthWidth: 'South Partition Width',
    partitionEastLength: 'East Partition Length',
    partitionEastWidth: 'East Partition Width',
    partitionWestLength: 'West Partition Length',
    partitionWestWidth: 'West Partition Width',
    outside: 'Outside Temperature',
    room: 'Room Temperature',
    outsideWb: 'Outside Wet Bulb',
    roomWb: 'Room Wet Bulb',
    outsideRh: 'Outside Relative Humidity',
    roomRh: 'Room Relative Humidity',
    outsideDp: 'Outside Dew Point',
    roomDp: 'Room Dew Point',
    outsideGr: 'Outside Grain',
    roomGr: 'Room Grain',
    occupancy: 'Occupancy',
    lighting: 'Lighting Load',
    eqLoad: 'Equipment Load',
    utility: 'Utility Type',
    sensibleHeat: 'Sensible Heat',
    latentHeat: 'Latent Heat',
    freshAir: 'Fresh Air',
    AirChange: 'Air Changes',
    selected: 'Selected ADP',
    indicated: 'Indicated ADP',
    // Difference fields
    summerDbDiff: 'Summer DB Difference',
    summerWbDiff: 'Summer WB Difference',
    summerRhDiff: 'Summer RH Difference',
    summerDpDiff: 'Summer DP Difference',
    summerGrDiff: 'Summer GR Difference',
    winterDbDiff: 'Winter DB Difference',
    winterWbDiff: 'Winter WB Difference',
    winterRhDiff: 'Winter RH Difference',
    winterDpDiff: 'Winter DP Difference',
    winterGrDiff: 'Winter GR Difference',
    monsoonDbDiff: 'Monsoon DB Difference',
    monsoonWbDiff: 'Monsoon WB Difference',
    monsoonRhDiff: 'Monsoon RH Difference',
    monsoonDpDiff: 'Monsoon DP Difference',
    monsoonGrDiff: 'Monsoon GR Difference'
  };

  return labels[field] || field;
};

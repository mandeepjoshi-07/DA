import { useCallback } from 'react';
import { HvacFormData } from '@/types/hvac-calculator';

export interface TabValidationResult {
  isValid: boolean;
  errors: string[];
  missingFields: string[];
}

export interface TabFieldGroups {
  [key: string]: (keyof HvacFormData)[];
}

// Define required fields for each tab
export const TAB_FIELD_GROUPS: TabFieldGroups = {
  project: [
    'projectName',
    'space_name',
    'area_width',
    'area_length',
    'size_sqrft',
    'height',
    'date'
  ],
  glass: [], // Optional tab - no required fields
  solar: [], // Optional tab - no required fields
  partitions: [], // Optional tab - no required fields
  conditions: [
    'outside', // Outside DB (°F)
    'room', // Room DB (°F)
    'outsideGr', // Outside Grain (°F)
    'roomGr' // Room Grain (°F)
  ],
  internal: [
    'utility',
    'occupancy',
    'lighting'
    // sensibleHeat and latentHeat are conditionally required
  ],
  ventilation: [
    'freshAir',
    'AirChange'
  ],
  adp: [
    'selected',
    'indicated'
  ]
};

export const useTabValidation = () => {
  const validateTab = useCallback((tabKey: string, formData: Partial<HvacFormData>): TabValidationResult => {
    const requiredFields = TAB_FIELD_GROUPS[tabKey] || [];
    const missingFields: string[] = [];
    const errors: string[] = [];

    // Handle optional tabs (glass, solar, partitions) - always valid
    if (['glass', 'solar', 'partitions'].includes(tabKey)) {
      return {
        isValid: true,
        errors: [],
        missingFields: []
      };
    }

    // Special handling for internal tab with conditional requirements
    if (tabKey === 'internal') {
      // Always check utility, occupancy, lighting
      const basicFields = ['utility', 'occupancy', 'lighting'];
      for (const field of basicFields) {
        const value = formData[field];
        if (value === undefined || value === null || value === '' || value === 0) {
          missingFields.push(field);
        }
      }

      // If utility is "other", also require sensibleHeat and latentHeat
      if (formData.utility === 'other') {
        if (!formData.sensibleHeat || formData.sensibleHeat <= 0) {
          missingFields.push('sensibleHeat');
        }
        if (!formData.latentHeat || formData.latentHeat <= 0) {
          missingFields.push('latentHeat');
        }
      }
    } else {
      // Check if required fields are present and valid
      for (const field of requiredFields) {
        const value = formData[field];
        
        // Check if field is missing or empty
        if (value === undefined || value === null || value === '' || value === 0) {
          missingFields.push(field);
        }
      }
    }

    // Validate the form data using individual field validation
    try {
      // Create a subset of data for validation
      const dataToValidate = requiredFields.reduce((acc, field) => {
        acc[field] = formData[field];
        return acc;
      }, {} as Record<string, any>);
      
      // Validate each field individually
      for (const field of requiredFields) {
        const value = dataToValidate[field];
        if (value !== undefined && value !== null && value !== '') {
          // Basic validation for each field type
          if (typeof value === 'number') {
            if (value < 0) {
              errors.push(`${field}: Value must be positive`);
            }
          } else if (typeof value === 'string') {
            if (value.length === 0) {
              errors.push(`${field}: This field is required`);
            }
          }
        }
      }
    } catch (error: any) {
      if (error.errors) {
        error.errors.forEach((err: any) => {
          errors.push(`${err.path.join('.')}: ${err.message}`);
        });
      }
    }

    return {
      isValid: missingFields.length === 0 && errors.length === 0,
      errors,
      missingFields
    };
  }, []);

  const getTabValidationMessage = useCallback((result: TabValidationResult): string => {
    if (result.isValid) return '';
    
    if (result.missingFields.length > 0) {
      return `Please fill all required fields: ${result.missingFields.join(', ')}`;
    }
    
    if (result.errors.length > 0) {
      return `Validation errors: ${result.errors.join(', ')}`;
    }
    
    return 'Please fill all required fields before proceeding.';
  }, []);

  const isTabAccessible = useCallback((tabKey: string, currentTab: string, completedTabs: string[]): boolean => {
    const tabOrder = ['project', 'glass', 'solar', 'partitions', 'conditions', 'internal', 'ventilation', 'adp'];
    const currentIndex = tabOrder.indexOf(currentTab);
    const targetIndex = tabOrder.indexOf(tabKey);
    
    // Can always access current tab
    if (tabKey === currentTab) return true;
    
    // Can access previous tabs
    if (targetIndex < currentIndex) return true;
    
    // Optional tabs (glass, solar, partitions) can be skipped
    if (['glass', 'solar', 'partitions'].includes(tabKey)) {
      return targetIndex <= currentIndex + 1;
    }
    
    // Can only access next tab if current tab is completed
    if (targetIndex === currentIndex + 1) {
      return completedTabs.includes(currentTab);
    }
    
    // Cannot access future tabs
    return false;
  }, []);

  return {
    validateTab,
    getTabValidationMessage,
    isTabAccessible,
    TAB_FIELD_GROUPS
  };
};

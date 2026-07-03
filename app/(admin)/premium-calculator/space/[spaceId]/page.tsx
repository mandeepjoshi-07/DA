'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Calculator, Download, FileText, Table, ArrowLeft, AlertCircle, Settings2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useParams, useRouter } from 'next/navigation';
import { useHvacValidation } from '@/hooks/use-hvac-validation';
import { usePreferences } from '@/lib/contexts/preferences-context';
import { useProjectUnitSystem } from '@/hooks/use-project-unit-system';

// Import tabbed input interface
import { TabbedInputInterface } from '@/components/hvac/TabbedInputInterface';

// Import types and validation
import { HvacFormData, HvacSpaceOutput } from '@/types/hvac-calculator';
import {  defaultHvacValues } from '@/lib/validations/hvac-validation';

// Import calculation results display component
import { CalculationResults } from '@/components/hvac/CalculationResults';
import { PdfExportService } from '@/lib/services/pdf-export-service';
import api, { isAxiosError, getErrorType, getUserMessage, isValidationError, getValidationDetails } from '@/lib/axios';
import { ExcelExportService } from '@/lib/services/excel-export-service';
import { convertHvacFromStorage, convertHvacToStorage } from '@/lib/utils/hvac-unit-conversion';

// Helper function to format date for date input
const formatDateForInput = (dateString: string | null | undefined): string => {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    return date.toISOString().split('T')[0];
  } catch (error) {
    console.error('Error formatting date:', error);
    return '';
  }
};

// Helper function to format field names for display
const formatFieldName = (fieldName: string): string => {
  const fieldLabels: { [key: string]: string } = {
    partition: 'Partition Area',
    partitionNorthLength: 'North Partition Length',
    partitionNorthWidth: 'North Partition Width',
    partitionSouthLength: 'South Partition Length',
    partitionSouthWidth: 'South Partition Width',
    partitionEastLength: 'East Partition Length',
    partitionEastWidth: 'East Partition Width',
    partitionWestLength: 'West Partition Length',
    partitionWestWidth: 'West Partition Width',
    size_sqrft: 'Area',
    area_width: 'Width',
    area_length: 'Length',
    height: 'Height',
    occupancy: 'Occupancy',
    lighting: 'Lighting Load',
    eqLoad: 'Equipment Load',
    freshAir: 'Fresh Air',
    AirChange: 'Air Changes',
    outside: 'Outside Temperature',
    room: 'Room Temperature',
    selected: 'ADP Selected',
    indicated: 'ADP Indicated'
  };

  return fieldLabels[fieldName] || fieldName.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
};

// Helper function to handle API errors properly
const handleApiError = (error: any, defaultMessage: string = 'An error occurred') => {
  console.error('API Error:', error);

  // Use enhanced axios error handling if available
  if (isAxiosError(error)) {
    const errorType = getErrorType(error);

    if (isValidationError(error)) {
      const validationDetails = getValidationDetails(error);
      return {
        type: 'validation',
        errors: validationDetails,
        message: getUserMessage(error),
        status: error.response?.status || 0
      };
    }

    return {
      type: errorType,
      message: getUserMessage(error),
      status: error.response?.status || 0,
      data: error.response?.data
    };
  }

  // Fallback for non-axios errors
  if (error.response) {
    const { status, data } = error.response;

    // Handle validation errors (400 status)
    if (status === 400 && data?.details && Array.isArray(data.details)) {
      return {
        type: 'validation',
        errors: data.details,
        message: data.message || 'Validation failed',
        status
      };
    }

    // Handle other HTTP errors
    return {
      type: 'http',
      message: data?.message || `Request failed with status ${status}`,
      status,
      data: data
    };
  }

  // Handle network errors
  if (error.request) {
    return {
      type: 'network',
      message: 'Network error - please check your connection',
      status: 0
    };
  }

  // Handle other errors
  return {
    type: 'unknown',
    message: error.message || defaultMessage,
    status: 0
  };
};

// Helper function to format error messages for display
const formatErrorMessage = (errorInfo: any, context: string = '') => {
  const statusText = errorInfo.status > 0 ? ` (Status: ${errorInfo.status})` : '';
  const contextText = context ? ` - ${context}` : '';

  // In development, show more detailed error information
  if (process.env.NODE_ENV === 'development') {
    return `${errorInfo.message}${statusText}${contextText}`;
  }

  // In production, show user-friendly messages
  switch (errorInfo.type) {
    case 'validation':
      return `Validation failed${statusText}${contextText}`;
    case 'network':
      return `Connection error - please check your internet connection${contextText}`;
    case 'http':
      if (errorInfo.status >= 500) {
        return `Server error - please try again later${contextText}`;
      } else if (errorInfo.status === 404) {
        return `Resource not found${contextText}`;
      } else if (errorInfo.status === 403) {
        return `Access denied${contextText}`;
      } else if (errorInfo.status === 401) {
        return `Authentication required${contextText}`;
      }
      return `${errorInfo.message}${statusText}${contextText}`;
    default:
      return `${errorInfo.message}${statusText}${contextText}`;
  }
};

export default function HvacCalculatorPage() {
  const [isCalculating, setIsCalculating] = useState(false);
  const [calculationResults, setCalculationResults] = useState<HvacSpaceOutput | null>(null);
  const [activeTab, setActiveTab] = useState('input');
  const [activeSeason, setActiveSeason] = useState<'summer' | 'winter' | 'monsoon'>('summer');
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [backendValidationErrors, setBackendValidationErrors] = useState<{ [key: string]: string }>({});
  const [isLoadingFromApi, setIsLoadingFromApi] = useState(false); // Flag to track if data is being loaded from API
  const resultsRef = React.useRef<HTMLDivElement>(null);
  const { spaceId: recordId } = useParams();
  const router = useRouter();
  const { preferences, isLoading: preferencesLoading } = usePreferences();
  const [spaceProjectId, setSpaceProjectId] = useState<string | null>(null);
  const { unitSystem, isLoading: isUnitLoading } = useProjectUnitSystem(spaceProjectId);
  // Raw Imperial data from API — held until unitSystem is resolved, then converted + reset into form
  const [rawStorageData, setRawStorageData] = useState<any>(null);
  // False for existing records until data is loaded + unit-converted; true for new records immediately
  const [isFormReady, setIsFormReady] = useState(!recordId);

  // Initialize validation hook with unit system
  const { validateForm, getFieldError, clearErrors } = useHvacValidation(unitSystem);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset,
  } = useForm<HvacFormData>({
    defaultValues: {
      ...defaultHvacValues,
      // Ensure ADP values are always set to defaults
      selected: 54,
      indicated: 55,
      // Set default date to today
      date: new Date().toISOString().split('T')[0],
    },
  });

  const formValues = watch();

  // Ensure ADP values are always set to defaults (fallback if company has no value)
  useEffect(() => {
    if (!formValues.selected || formValues.selected === 0) {
      setValue('selected', 54);
    }
    if (!formValues.indicated || formValues.indicated === 0) {
      setValue('indicated', 55);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Once unitSystem is resolved AND we have raw loaded data → convert + apply to form
  useEffect(() => {
    if (!rawStorageData || isUnitLoading) return
    const displayData = convertHvacFromStorage(rawStorageData, unitSystem)
    reset(displayData)
    setRawStorageData(null) // clear after applying — prevents re-running
    setIsFormReady(true)    // signal that form is now filled with correct converted values
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawStorageData, unitSystem, isUnitLoading])

  // Load company HVAC factor defaults and pre-fill factor fields (only for new calculations)
  useEffect(() => {
    if (recordId) return; // existing calc: factors come from saved spaceInput JSON
    const loadCompanyFactors = async () => {
      try {
        const { data } = await api.get('/api/company');
        if (data?.success && data?.company) {
          const c = data.company;
          const glassFactor = c.hvacGlassFactor ? Number(c.hvacGlassFactor) : undefined;
          const wallFactor  = c.hvacWallFactor  ? Number(c.hvacWallFactor)  : undefined;
          const roofFactor  = c.hvacRoofFactor  ? Number(c.hvacRoofFactor)  : undefined;
          const partFactor  = c.hvacPartitionFactor      ? Number(c.hvacPartitionFactor)      : undefined;
          const glassPartFactor = c.hvacGlassPartitionFactor ? Number(c.hvacGlassPartitionFactor) : undefined;

          if (glassFactor !== undefined) {
            const glassKeys = ['nGlassFactor','neGlassFactor','eGlassFactor','seGlassFactor','sGlassFactor','swGlassFactor','wGlassFactor','nwGlassFactor','skyLightFactor'] as const;
            glassKeys.forEach(k => setValue(k as keyof HvacFormData, glassFactor));
          }
          if (wallFactor !== undefined) {
            const wallKeys = ['nWallFactor','neWallFactor','eWallFactor','seWallFactor','sWallFactor','swWallFactor','wWallFactor','nwWallFactor'] as const;
            wallKeys.forEach(k => setValue(k as keyof HvacFormData, wallFactor));
          }
          if (roofFactor !== undefined) {
            setValue('roofSunFactor' as keyof HvacFormData, roofFactor);
            setValue('roofShadedFactor' as keyof HvacFormData, roofFactor);
          }
          if (glassPartFactor !== undefined) {
            setValue('allGlassFactor' as keyof HvacFormData, glassPartFactor);
          }
          if (partFactor !== undefined) {
            setValue('partitionFactor' as keyof HvacFormData, partFactor);
            setValue('ceilingFactor' as keyof HvacFormData, partFactor);
            setValue('floorFactor' as keyof HvacFormData, partFactor);
          }
          if (c.hvacAdpSelected) setValue('selected', Number(c.hvacAdpSelected));
          if (c.hvacAdpIndicated) setValue('indicated', Number(c.hvacAdpIndicated));
        }
      } catch {
        // silently ignore — form already has hardcoded defaults
      }
    };
    loadCompanyFactors();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Prefill when id is present in URL
  useEffect(() => {
    const loadById = async () => {
      if (!recordId) return;
      // Wait for preferences to load before loading data
      if (preferencesLoading || !preferences) {
        // Preferences not loaded yet, skip for now
        // This will be called again when preferences load
        return;
      }
      setIsCalculating(true);
      setIsLoadingFromApi(true); // Set flag to prevent auto-recalculation
      try {
        const { data: json } = await api.get(`/api/hvac-calculations/${recordId}`);
        if (json?.success && json?.data) {
          if (json.data.projectId) setSpaceProjectId(json.data.projectId);
          const spaceInput = json.data.spaceInput;
          const spaceOutput = json.data.spaceOutput;
          if (spaceInput) {
            // Use API values directly without conversion
            const convertedInput: any = {
              ...spaceInput,
              projectName: spaceInput.projectName,
              space_name: spaceInput.space_name || spaceInput.spaceName || '',
              size_sqrft: spaceInput.size_sqrft || spaceInput.sizeSqrft || 0,
              size_cuft: spaceInput.size_cuft || spaceInput.sizeCuft || 0,
              height: spaceInput.height || 0,
              date: formatDateForInput(spaceInput.date) || formatDateForInput(json?.data?.createdAt) || formatDateForInput(json?.data?.updatedAt),
              rev: spaceInput.rev || spaceInput.rev || '',
              // Set default ADP values if null or 0
              selected: (spaceInput.selected && spaceInput.selected !== 0) ? spaceInput.selected : 54,
              indicated: (spaceInput.indicated && spaceInput.indicated !== 0) ? spaceInput.indicated : 55,
            };
            
            // Assign area dimensions directly if present
            if (spaceInput.area_width) convertedInput.area_width = spaceInput.area_width;
            if (spaceInput.area_length) convertedInput.area_length = spaceInput.area_length;
            
            // Assign glass length/width fields directly
            const glassFields = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
            glassFields.forEach(prefix => {
              const lengthKey = `${prefix}GlassLength`;
              const widthKey = `${prefix}GlassWidth`;
              if (spaceInput[lengthKey as keyof typeof spaceInput]) {
                convertedInput[lengthKey] = spaceInput[lengthKey as keyof typeof spaceInput] as number;
              }
              if (spaceInput[widthKey as keyof typeof spaceInput]) {
                convertedInput[widthKey] = spaceInput[widthKey as keyof typeof spaceInput] as number;
              }
            });
            
            // Assign partition length/width fields directly
            const partitionDirections = ['North', 'South', 'East', 'West'];
            partitionDirections.forEach(direction => {
              const lengthKey = `partition${direction}Length`;
              const widthKey = `partition${direction}Width`;
              if (spaceInput[lengthKey as keyof typeof spaceInput]) {
                convertedInput[lengthKey] = spaceInput[lengthKey as keyof typeof spaceInput] as number;
              }
              if (spaceInput[widthKey as keyof typeof spaceInput]) {
                convertedInput[widthKey] = spaceInput[widthKey as keyof typeof spaceInput] as number;
              }
            });
            
            // Store raw Imperial data — the conversion effect will apply it
            // once useProjectUnitSystem has resolved the project's unitSystem
            setRawStorageData(convertedInput);
          }
          if (spaceOutput) {
            setCalculationResults({ space_output: spaceOutput });
            if (spaceOutput && Object.keys(spaceOutput).length > 0) {
              setActiveTab('results');
            } else {
              setActiveTab('input');
            }
          } else {
            // If status is pending (no output), set input tab as active
            setActiveTab('input');
          }
        } else {
          toast.error(json?.error || 'Failed to load HVAC record');
          setIsFormReady(true); // unblock the form so user sees error state, not infinite spinner
        }
      } catch (error: any) {
        const errorInfo = handleApiError(error, 'Failed to load HVAC record');
        toast.error(formatErrorMessage(errorInfo, 'data loading'), {
          duration: 5000,
        });
        setIsFormReady(true); // unblock the form on API error
      } finally {
        setIsCalculating(false);
        setIsLoadingFromApi(false); // Reset flag after loading completes
      }
    };
    loadById();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordId, preferences?.unitSystem, preferencesLoading]);

  const handleValueChange = useCallback((field: keyof HvacFormData, value: string) => {
    // Clear backend validation errors when user starts typing
    if (backendValidationErrors[field]) {
      const newErrors = { ...backendValidationErrors };
      delete newErrors[field];
      setBackendValidationErrors(newErrors);
    }

    // Define which fields should be treated as strings
    const stringFields: (keyof HvacFormData)[] = ['projectName', 'space_name', 'date', 'rev', 'utility', 'floorName', 'proposedUnit', 'glassType'];

    if (stringFields.includes(field)) {
      setValue(field, value);
    } else {
      const numericValue = parseFloat(value) || 0;
      setValue(field, numericValue);

      // Skip auto-calculation if data is being loaded from API
      // This prevents recalculating area/volume from slightly imprecise converted dimensions
      if (isLoadingFromApi) {
        return;
      }

      // Real-time validation for numeric fields
      if (value !== '' && value !== '0') {
        const validation = validateForm({ ...formValues, [field]: numericValue });
        const fieldError = validation.getFieldError(field);
        if (fieldError) {
          // Show immediate feedback for critical errors
          if (fieldError.type === 'range') {
            toast.error(`${fieldError.message}`, {
              duration: 3000,
            });
          }
        }
      }

      // Auto-calculate area when width or length changes
      if (field === 'area_width' || field === 'area_length') {
        const currentValues = formValues;
        const width = field === 'area_width' ? numericValue : currentValues.area_width || 0;
        const length = field === 'area_length' ? numericValue : currentValues.area_length || 0;
        const area = Math.round((width * length) * 100) / 100; // Round to 2 decimal places
        setValue('size_sqrft', area);

        // Also update volume when area changes
        const height = currentValues.height || 0;
        const volume = Math.ceil(area * height); // Round to the nearest integer
        setValue('size_cuft', volume);
      }

      // Auto-calculate volume when area or height changes
      if (field === 'size_sqrft' || field === 'height') {
        const currentValues = formValues;
        const area = field === 'size_sqrft' ? numericValue : currentValues.size_sqrft || 0;
        const height = field === 'height' ? numericValue : currentValues.height || 0;
        const volume = Math.ceil(area * height); // Round to the nearest integer
        setValue('size_cuft', volume);
      }

      // Auto-calculate glass areas when length or width changes
      const glassFields = [
        { length: 'nGlassLength', width: 'nGlassWidth', area: 'nGlass' },
        { length: 'neGlassLength', width: 'neGlassWidth', area: 'neGlass' },
        { length: 'eGlassLength', width: 'eGlassWidth', area: 'eGlass' },
        { length: 'seGlassLength', width: 'seGlassWidth', area: 'seGlass' },
        { length: 'sGlassLength', width: 'sGlassWidth', area: 'sGlass' },
        { length: 'swGlassLength', width: 'swGlassWidth', area: 'swGlass' },
        { length: 'wGlassLength', width: 'wGlassWidth', area: 'wGlass' },
        { length: 'nwGlassLength', width: 'nwGlassWidth', area: 'nwGlass' },
        { length: 'skyLightLength', width: 'skyLightWidth', area: 'skyLight' },
      ];

      for (const { length, width, area } of glassFields) {
        if (field === length || field === width) {
          const currentValues = formValues;
          const lengthValue = field === length ? numericValue : (currentValues[length as keyof HvacFormData] as number) || 0;
          const widthValue = field === width ? numericValue : (currentValues[width as keyof HvacFormData] as number) || 0;
          const calculatedArea = Math.round((lengthValue * widthValue) * 100) / 100; // Round to 2 decimal places
          setValue(area as keyof HvacFormData, calculatedArea);
        }
      }

      // Auto-calculate solar gain wall glass areas when length or width changes
      const solarGainWallGlassFields = [
        { length: 'nTransGainWallGlassLength', width: 'nTransGainWallGlassWidth', area: 'nTransGainWallGlass' },
        { length: 'neTransGainWallGlassLength', width: 'neTransGainWallGlassWidth', area: 'neTransGainWallGlass' },
        { length: 'eTransGainWallGlassLength', width: 'eTransGainWallGlassWidth', area: 'eTransGainWallGlass' },
        { length: 'seTransGainWallGlassLength', width: 'seTransGainWallGlassWidth', area: 'seTransGainWallGlass' },
        { length: 'sTransGainWallGlassLength', width: 'sTransGainWallGlassWidth', area: 'sTransGainWallGlass' },
        { length: 'swTransGainWallGlassLength', width: 'swTransGainWallGlassWidth', area: 'swTransGainWallGlass' },
        { length: 'wTransGainWallGlassLength', width: 'wTransGainWallGlassWidth', area: 'wTransGainWallGlass' },
        { length: 'nwTransGainWallGlassLength', width: 'nwTransGainWallGlassWidth', area: 'nwTransGainWallGlass' },
      ];

      for (const { length, width, area } of solarGainWallGlassFields) {
        if (field === length || field === width) {
          const currentValues = formValues;
          const lengthValue = field === length ? numericValue : (currentValues[length as keyof HvacFormData] as number) || 0;
          const widthValue = field === width ? numericValue : (currentValues[width as keyof HvacFormData] as number) || 0;
          const calculatedArea = Math.round((lengthValue * widthValue) * 100) / 100; // Round to 2 decimal places
          setValue(area as keyof HvacFormData, calculatedArea);
        }
      }

      // Auto-calculate roof areas when length or width changes
      const roofFields = [
        { length: 'roofSunLength', width: 'roofSunWidth', area: 'roofSun' },
        { length: 'roofShadedLength', width: 'roofShadedWidth', area: 'roofShaded' },
      ];

      for (const { length, width, area } of roofFields) {
        if (field === length || field === width) {
          const currentValues = formValues;
          const lengthValue = field === length ? numericValue : (currentValues[length as keyof HvacFormData] as number) || 0;
          const widthValue = field === width ? numericValue : (currentValues[width as keyof HvacFormData] as number) || 0;
          const calculatedArea = Math.round((lengthValue * widthValue) * 100) / 100; // Round to 2 decimal places
          setValue(area as keyof HvacFormData, calculatedArea);
        }
      }

      // Auto-calculate partition areas when length or width changes
      const partitionFields = [
        { length: 'partitionNorthLength', width: 'partitionNorthWidth' },
        { length: 'partitionSouthLength', width: 'partitionSouthWidth' },
        { length: 'partitionEastLength', width: 'partitionEastWidth' },
        { length: 'partitionWestLength', width: 'partitionWestWidth' },
      ];

      for (const { length, width } of partitionFields) {
        if (field === length || field === width) {
          const currentValues = formValues;
          const lengthValue = field === length ? numericValue : (currentValues[length as keyof HvacFormData] as number) || 0;
          const widthValue = field === width ? numericValue : (currentValues[width as keyof HvacFormData] as number) || 0;
          const calculatedArea = Math.round((lengthValue * widthValue) * 100) / 100; // Round to 2 decimal places

          // Update the individual partition area (this will be used by the component to calculate total)
          // We don't need to set a specific field here as the component calculates it dynamically
        }
      }
    }
  }, [setValue, formValues, isLoadingFromApi, backendValidationErrors, validateForm]);

  const onSubmit = async (data: HvacFormData) => {
    // Clear previous validation errors
    clearErrors();
    setShowValidationErrors(false);
    setBackendValidationErrors({});

    // Validate form data
    const validation = validateForm(data);
    console.log('Validation result:', validation);
    if (!validation.isValid) {
      setShowValidationErrors(true);

      // Show detailed error messages
      const errorMessages = validation.errors.map(error => {
        const fieldLabel = formatFieldName(error.field);
        return `${fieldLabel}: ${error.message}`;
      });

      // Show first error as primary toast
      const firstError = validation.errors[0];
      if (firstError) {
        const fieldLabel = formatFieldName(firstError.field);
        toast.error(`${fieldLabel}: ${firstError.message}`, {
          duration: 5000,
        });
      }

      // Show summary of all errors
      if (validation.errors.length > 1) {
        toast.error(`Found ${validation.errors.length} validation errors. Please check all fields.`, {
          duration: 3000,
        });
      }

      return;
    }

    setIsCalculating(true);
    try {
      // Calculate size_cuft if not provided
      if (!data.size_cuft) {
        data.size_cuft = Math.round(data.size_sqrft * data.height); // Round to the nearest integer
      }

      // Convert display values back to Imperial before saving
      // (DB always stores Imperial: ft, sqft, cuft, °F, gr/lb)
      const dataToSave: any = convertHvacToStorage(data, unitSystem);

      // Decide whether to save/update based on URL params
      let url = '/api/hvac-calculations/calculate';
      if (recordId) {
        url += `?save=true&id=${encodeURIComponent(recordId as string)}`;
      }

      const { data: result } = await api.post(url, dataToSave);

      if (result.success) {
        // Normalize response shape: calculate returns data.space_output; save/update returns data.spaceOutput
        const spaceOutput = result?.data?.space_output || result?.data?.spaceOutput;
        if (spaceOutput) {
          setCalculationResults({ space_output: spaceOutput });
        } else if (result?.data) {
          // Fallback to existing shape if already compliant
          setCalculationResults(result.data);
        }
        setActiveTab('results');
        if (recordId) {
          toast.success(recordId ? 'HVAC calculation updated successfully!' : 'HVAC calculation saved successfully!');
        } else {
          toast.success('HVAC calculations completed successfully!');
        }
      } else {
        // Handle backend validation errors
        if (result.details && Array.isArray(result.details)) {
          // Store backend validation errors for field highlighting
          const errorMap: { [key: string]: string } = {};
          result.details.forEach((error: any) => {
            errorMap[error.field] = error.message;
          });
          setBackendValidationErrors(errorMap);

          // Show first validation error
          const firstError = result.details[0];
          const fieldLabel = formatFieldName(firstError.field);
          toast.error(`${fieldLabel}: ${firstError.message}`, {
            duration: 5000,
          });

          // Show summary if multiple errors
          if (result.details.length > 1) {
            toast.error(`Found ${result.details.length} validation errors. Please check all fields.`, {
              duration: 3000,
            });
          }
        } else {
          toast.error(result.message || 'Calculation failed');
        }
      }
    } catch (error: any) {
      const errorInfo = handleApiError(error, 'An error occurred during calculation');

      if (errorInfo.type === 'validation') {
        // Store backend validation errors for field highlighting
        const errorMap: { [key: string]: string } = {};
        errorInfo.errors.forEach((err: any) => {
          errorMap[err.field] = err.message;
        });
        setBackendValidationErrors(errorMap);

        // Show first validation error
        const firstError = errorInfo.errors[0];
        const fieldLabel = formatFieldName(firstError.field);
        toast.error(`${fieldLabel}: ${firstError.message}`, {
          duration: 5000,
        });

        // Show summary if multiple errors
        if (errorInfo.errors.length > 1) {
          toast.error(`Found ${errorInfo.errors.length} validation errors. Please check all fields.`, {
            duration: 3000,
          });
        }
      } else {
        // Handle other types of errors
        toast.error(formatErrorMessage(errorInfo, 'calculation'), {
          duration: 5000,
        });
      }
    } finally {
      setIsCalculating(false);
    }
  };

  const handleReset = () => {
    reset(defaultHvacValues);
    setCalculationResults(null);
    setActiveTab('input');
    setBackendValidationErrors({});
    setShowValidationErrors(false);
  };

  const handleExportPDF = async () => {
    if (!calculationResults || !resultsRef.current) return;

    try {
      await PdfExportService.downloadPdfFromElement(resultsRef.current, formValues, activeSeason, preferences?.dateFormat);
      toast.success('PDF export initiated');
    } catch (error: any) {
      const errorInfo = handleApiError(error, 'Failed to export PDF');
      toast.error(formatErrorMessage(errorInfo, 'PDF export'), {
        duration: 5000,
      });
    }
  };

  const handleExportExcel = async () => {
    if (!calculationResults) return;

    try {
      await ExcelExportService.downloadExcel(formValues, calculationResults, unitSystem);
      toast.success('Excel file downloaded successfully');
    } catch (error: any) {
      const errorInfo = handleApiError(error, 'Failed to export Excel');
      toast.error(formatErrorMessage(errorInfo, 'Excel export'), {
        duration: 5000,
      });
    }
  };

  const handleQuickSave = async () => {
    setIsCalculating(true);

    // Prepare all form data for saving
    // Ensure size_cuft is calculated if not provided
    const allFormData: any = {
      ...formValues,
      size_cuft: formValues.size_cuft || Math.round(formValues.size_sqrft * formValues.height),
    };

    try {
      let url = '/api/hvac-calculations/save';
      if (recordId) {
        url += `?id=${encodeURIComponent(recordId as string)}`;
      }

      const { data: result } = await api.post(url, allFormData);

      if (result.success) {
        toast.success(recordId ? 'All form data updated successfully!' : 'All form data saved successfully!');
      } else {
        toast.error(result.message || 'Save failed');
      }
    } catch (error: any) {
      const errorInfo = handleApiError(error, 'An error occurred while saving');

      if (errorInfo.type === 'validation') {
        // Store backend validation errors for field highlighting
        const errorMap: { [key: string]: string } = {};
        errorInfo.errors.forEach((err: any) => {
          errorMap[err.field] = err.message;
        });
        setBackendValidationErrors(errorMap);

        // Show first validation error
        const firstError = errorInfo.errors[0];
        const fieldLabel = formatFieldName(firstError.field);
        toast.error(`${fieldLabel}: ${firstError.message}`, {
          duration: 5000,
        });

        // Show summary if multiple errors
        if (errorInfo.errors.length > 1) {
          toast.error(`Found ${errorInfo.errors.length} validation errors. Please check all fields.`, {
            duration: 3000,
          });
        }
      } else {
        // Try fallback save method
        try {
          let fallbackUrl = '/api/hvac-calculations/calculate?save=true';
          if (recordId) {
            fallbackUrl += `&id=${encodeURIComponent(recordId as string)}`;
          }
          const fallbackResult = await api.post(fallbackUrl, allFormData);
          if (fallbackResult.data.success) {
            toast.success(recordId ? 'All form data updated successfully!' : 'All form data saved successfully!');
          } else {
            toast.error(fallbackResult.data.message || 'Save failed');
          }
        } catch (fallbackError: any) {
          const fallbackErrorInfo = handleApiError(fallbackError, 'An error occurred while saving');
          toast.error(formatErrorMessage(fallbackErrorInfo, 'save fallback'), {
            duration: 5000,
          });
        }
      }
    } finally {
      setIsCalculating(false);
    }
  };


  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="space-y-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.back()}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Spaces
            </Button>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold tracking-tight text-gray-900">
                HVAC Calculator
              </h1>
              {!isUnitLoading && (
                <Badge variant="outline" className="text-sm px-3 py-1 flex items-center gap-1">
                  <Settings2 className="h-3 w-3" />
                  {unitSystem === 'SI' ? 'SI (Metric)' : 'Imperial'}
                </Badge>
              )}
            </div>
          </div>
          <p className="text-gray-600 mt-2">
            Comprehensive HVAC load calculation tool for summer, winter, and monsoon conditions.{' '}
            <span className="text-xs text-muted-foreground">Unit system is set in Project Settings.</span>
          </p>
        </div>

        {/* Show a spinner until existing record data is loaded and unit-converted */}
        {!isFormReady && (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Loading unit system...</span>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className={`w-full ${!isFormReady ? 'hidden' : ''}`}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="input" className="flex items-center gap-2">
              <Calculator className="h-4 w-4" />
              Input Data
            </TabsTrigger>
            <TabsTrigger value="results" className="flex items-center gap-2" disabled={!calculationResults}>
              <FileText className="h-4 w-4" />
              Results (Summer/Winter/Monsoon)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="input" className="space-y-6">
            <TabbedInputInterface
              register={register}
              errors={errors}
              values={formValues}
              onValueChange={handleValueChange}
              handleSubmit={handleSubmit}
              onSubmit={onSubmit}
              isCalculating={isCalculating}
              onReset={handleReset}
              onQuickSave={handleQuickSave}
              validationErrors={showValidationErrors ? getFieldError : undefined}
              backendValidationErrors={backendValidationErrors}
              unitSystem={unitSystem}
            />
          </TabsContent>

          <TabsContent value="results" className="space-y-6">
            {calculationResults && (
              <>
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Calculation Results</CardTitle>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleExportPDF}
                          className="flex items-center gap-2"
                        >
                          <Download className="h-4 w-4" />
                          Export PDF
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleExportExcel}
                          className="flex items-center gap-2"
                        >
                          <Table className="h-4 w-4" />
                          Export Excel
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <Alert>
                      <AlertDescription>
                        Calculations completed successfully! Results are organized by season below. Use the tabs to switch between Summer, Winter, and Monsoon calculations. Each season shows a summary of key metrics and detailed breakdowns.
                      </AlertDescription>
                    </Alert>
                  </CardContent>
                </Card>

                <div ref={resultsRef}>
                  <CalculationResults 
                    results={calculationResults} 
                    onSeasonChange={setActiveSeason}
                  />
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
        {isCalculating && isFormReady && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="flex items-center gap-3 rounded-md bg-white px-4 py-3 shadow-md">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              <span className="text-sm font-medium text-gray-700">Processing...</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Custom hook for HVAC calculator functionality
// Provides state management and calculation logic

import { useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { HvacFormData, HvacSpaceOutput } from '@/types/hvac-calculator';
import { hvacInputSchema, defaultHvacValues } from '@/lib/validations/hvac-validation';

export const useHvacCalculator = () => {
  const [isCalculating, setIsCalculating] = useState(false);
  const [calculationResults, setCalculationResults] = useState<HvacSpaceOutput | null>(null);

  const form = useForm<HvacFormData>({
    resolver: zodResolver(hvacInputSchema as any),
    defaultValues: defaultHvacValues,
  });

  const { setValue, watch } = form;
  const formValues = watch();

  const handleValueChange = useCallback((field: keyof HvacFormData, value: string) => {
    const numericValue = parseFloat(value) || 0;
    setValue(field, numericValue);
  }, [setValue]);

  const calculate = useCallback(async (data: HvacFormData) => {
    setIsCalculating(true);
    try {
      // Calculate size_cuft if not provided
      if (!data.size_cuft) {
        data.size_cuft = data.size_sqrft * data.height;
      }

      const response = await fetch('/api/hvac-calculations/calculate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (result.success) {
        setCalculationResults(result.data);
        toast.success('HVAC calculations completed successfully!');
        return result.data;
      } else {
        toast.error(result.message || 'Calculation failed');
        throw new Error(result.message || 'Calculation failed');
      }
    } catch (error) {
      console.error('Calculation error:', error);
      toast.error('An error occurred during calculation');
      throw error;
    } finally {
      setIsCalculating(false);
    }
  }, []);

  const calculateSummer = useCallback(async (data: HvacFormData) => {
    setIsCalculating(true);
    try {
      if (!data.size_cuft) {
        data.size_cuft = data.size_sqrft * data.height;
      }

      const response = await fetch('/api/hvac-calculations/summer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (result.success) {
        setCalculationResults(result.data);
        toast.success('Summer HVAC calculations completed successfully!');
        return result.data;
      } else {
        toast.error(result.message || 'Summer calculation failed');
        throw new Error(result.message || 'Summer calculation failed');
      }
    } catch (error) {
      console.error('Summer calculation error:', error);
      toast.error('An error occurred during summer calculation');
      throw error;
    } finally {
      setIsCalculating(false);
    }
  }, []);

  const calculateWinter = useCallback(async (data: HvacFormData) => {
    setIsCalculating(true);
    try {
      if (!data.size_cuft) {
        data.size_cuft = data.size_sqrft * data.height;
      }

      const response = await fetch('/api/hvac-calculations/winter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (result.success) {
        setCalculationResults(result.data);
        toast.success('Winter HVAC calculations completed successfully!');
        return result.data;
      } else {
        toast.error(result.message || 'Winter calculation failed');
        throw new Error(result.message || 'Winter calculation failed');
      }
    } catch (error) {
      console.error('Winter calculation error:', error);
      toast.error('An error occurred during winter calculation');
      throw error;
    } finally {
      setIsCalculating(false);
    }
  }, []);

  const calculateMonsoon = useCallback(async (data: HvacFormData) => {
    setIsCalculating(true);
    try {
      if (!data.size_cuft) {
        data.size_cuft = data.size_sqrft * data.height;
      }

      const response = await fetch('/api/hvac-calculations/monsoon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (result.success) {
        setCalculationResults(result.data);
        toast.success('Monsoon HVAC calculations completed successfully!');
        return result.data;
      } else {
        toast.error(result.message || 'Monsoon calculation failed');
        throw new Error(result.message || 'Monsoon calculation failed');
      }
    } catch (error) {
      console.error('Monsoon calculation error:', error);
      toast.error('An error occurred during monsoon calculation');
      throw error;
    } finally {
      setIsCalculating(false);
    }
  }, []);

  const reset = useCallback(() => {
    form.reset(defaultHvacValues);
    setCalculationResults(null);
  }, [form]);

  return {
    // Form state
    form,
    formValues,
    handleValueChange,
    
    // Calculation state
    isCalculating,
    calculationResults,
    
    // Calculation methods
    calculate,
    calculateSummer,
    calculateWinter,
    calculateMonsoon,
    
    // Utility methods
    reset,
  };
};

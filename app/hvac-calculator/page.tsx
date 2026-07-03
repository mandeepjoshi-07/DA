'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Calculator, Download, FileText, Table } from 'lucide-react';
import { toast } from 'sonner';
import { useSearchParams } from 'next/navigation';

// Import tabbed input interface
import { TabbedInputInterface } from '@/components/hvac/TabbedInputInterface';
import { useProjectUnitSystem } from '@/hooks/use-project-unit-system';

// Import types and validation
import { HvacFormData, HvacSpaceOutput } from '@/types/hvac-calculator';
import { hvacInputSchema, defaultHvacValues } from '@/lib/validations/hvac-validation';

// Import calculation results display component
import { CalculationResults } from '@/components/hvac/CalculationResults';
import { PdfExportService } from '@/lib/services/pdf-export-service';
import { ExcelExportService } from '@/lib/services/excel-export-service';

export default function HvacCalculatorPage() {
  const [isCalculating, setIsCalculating] = useState(false);
  const [calculationResults, setCalculationResults] = useState<HvacSpaceOutput | null>(null);
  const [activeTab, setActiveTab] = useState('input');
  const searchParams = useSearchParams();
  const recordId = searchParams.get('id');
  const projectId = searchParams.get('projectId');
  const { unitSystem } = useProjectUnitSystem(projectId);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset,
  } = useForm<HvacFormData>({
    resolver: zodResolver((hvacInputSchema as any).partial()),
    defaultValues: defaultHvacValues,
  });

  const formValues = watch();

  // Prefill when id is present in URL
  useEffect(() => {
    const loadById = async () => {
      if (!recordId) return;
      setIsCalculating(true);
      try {
        const res = await fetch(`/api/hvac-calculations/${recordId}`);
        const json = await res.json();
        if (json?.success && json?.data) {
          const spaceInput = json.data.spaceInput;
          const spaceOutput = json.data.spaceOutput;
          if (spaceInput) {
            reset(spaceInput);
          }
          if (spaceOutput) {
            setCalculationResults({ space_output: spaceOutput });
            setActiveTab('results');
          }
        } else {
          toast.error(json?.error || 'Failed to load HVAC record');
        }
      } catch (e) {
        toast.error('Failed to load HVAC record');
      } finally {
        setIsCalculating(false);
      }
    };
    loadById();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordId]);

  const handleValueChange = useCallback((field: keyof HvacFormData, value: string) => {
    // Define which fields should be treated as strings
    const stringFields: (keyof HvacFormData)[] = ['projectName', 'space_name', 'date', 'rev'];
    
    if (stringFields.includes(field)) {
      setValue(field, value);
    } else {
      const numericValue = parseFloat(value) || 0;
      setValue(field, numericValue);
      
      // Auto-calculate volume when area or height changes
      if (field === 'size_sqrft' || field === 'height') {
        const currentValues = formValues;
        const area = field === 'size_sqrft' ? numericValue : currentValues.size_sqrft || 0;
        const height = field === 'height' ? numericValue : currentValues.height || 0;
        const volume = Math.ceil(area * height); // Round to the nearest integer
        setValue('size_cuft', volume);
      }
    }
  }, [setValue, formValues]);

  const onSubmit = async (data: HvacFormData) => {
    setIsCalculating(true);
    try {
      // Calculate size_cuft if not provided
      if (!data.size_cuft) {
        data.size_cuft = Math.round(data.size_sqrft * data.height); // Round to the nearest integer
      }

      // Decide whether to save/update based on URL params
      let url = '/api/hvac-calculations/calculate';
      if (recordId) {
        url += `?save=true&id=${encodeURIComponent(recordId)}`;
      } else if (projectId) {
        url += `?save=true&projectId=${encodeURIComponent(projectId)}`;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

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
        if (recordId || projectId) {
          toast.success(recordId ? 'HVAC calculation updated successfully!' : 'HVAC calculation saved successfully!');
        } else {
          toast.success('HVAC calculations completed successfully!');
        }
      } else {
        toast.error(result.message || 'Calculation failed');
      }
    } catch (error) {
      console.error('Calculation error:', error);
      toast.error('An error occurred during calculation');
    } finally {
      setIsCalculating(false);
    }
  };

  const handleReset = () => {
    reset(defaultHvacValues);
    setCalculationResults(null);
    setActiveTab('input');
  };

  const handleExportPDF = async () => {
    if (!calculationResults) return;
    
    try {
      PdfExportService.downloadPdf(formValues, calculationResults, 'summer');
      toast.success('PDF export initiated');
    } catch (error) {
      toast.error('Failed to export PDF');
    }
  };

  const handleExportExcel = async () => {
    if (!calculationResults) return;
    
    try {
      await ExcelExportService.downloadExcel(formValues, calculationResults);
      toast.success('Excel file downloaded successfully');
    } catch (error) {
      toast.error('Failed to export Excel');
    }
  };

  const handleQuickSave = async () => {
    setIsCalculating(true);
    try {
      const minimal: any = {
        projectName: formValues.projectName || '',
        space_name: (formValues as any).space_name || '',
        height: Number((formValues as any).height || 0),
      };

      let url = '/api/hvac-calculations/calculate?save=true';
      if (recordId) url += `&id=${encodeURIComponent(recordId)}`;
      else if (projectId) url += `&projectId=${encodeURIComponent(projectId)}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(minimal),
      });
      const json = await res.json();
      if (json?.success) {
        const spaceOutput = json?.data?.space_output || json?.data?.spaceOutput;
        if (spaceOutput) setCalculationResults({ space_output: spaceOutput });
        setActiveTab('results');
        toast.success(recordId ? 'Saved update' : 'Saved');
      } else {
        toast.error(json?.error || 'Quick save failed');
      }
    } catch (e) {
      toast.error('Quick save failed');
    } finally {
      setIsCalculating(false);
    }
  };

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-foreground mb-2">
            HVAC Calculator
          </h1>
          <p className="text-gray-600 dark:text-muted-foreground">
            Comprehensive HVAC load calculation tool for summer, winter, and monsoon conditions
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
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

                <CalculationResults results={calculationResults} />
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

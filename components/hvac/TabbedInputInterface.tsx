'use client';

import React, { useState, useCallback } from 'react';
import { UseFormRegister, FieldErrors, UseFormHandleSubmit } from 'react-hook-form';
import { UnitSystem } from '@/lib/constants/preferences';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { HvacFormData } from '@/types/hvac-calculator';
import { useTabValidation } from '@/hooks/use-tab-validation';
import {
  Building2,
  Square,
  Sun,
  Thermometer,
  Users,
  Wind,
  Settings,
  Calculator,
  Loader2,
  FileText,
  ChevronLeft,
  ChevronRight,
  Check,
  AlertCircle,
  Lock
} from 'lucide-react';

// Import form sections
import { ProjectInfoSection } from './ProjectInfoSection';
import { GlassAreasSection } from './GlassAreasSection';
import { SolarGainWallSection } from './SolarGainWallSection';
import { GainExceptWallSection } from './GainExceptWallSection';
import { ConditionsSection } from './ConditionsSection';
import { InternalHeatSection } from './InternalHeatSection';
import { FreshAirSection } from './FreshAirSection';
import { ADPSection } from './ADPSection';
import { UnitSelectionSection } from './UnitSelectionSection';

interface TabbedInputInterfaceProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: HvacFormData;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
  handleSubmit: UseFormHandleSubmit<HvacFormData>;
  onSubmit: (data: HvacFormData) => void;
  isCalculating: boolean;
  onReset: () => void;
  onQuickSave?: () => void;
  validationErrors?: (field: keyof HvacFormData) => { field: string; message: string; type: string } | undefined;
  backendValidationErrors?: { [key: string]: string };
  unitSystem?: UnitSystem;
}

export const TabbedInputInterface: React.FC<TabbedInputInterfaceProps> = ({
  register,
  errors,
  values,
  onValueChange,
  handleSubmit,
  onSubmit,
  isCalculating,
  onReset,
  onQuickSave,
  validationErrors,
  backendValidationErrors,
  unitSystem,
}) => {
  const [currentTab, setCurrentTab] = useState('project');
  const [completedTabs, setCompletedTabs] = useState<string[]>([]);
  const [tabValidationMessage, setTabValidationMessage] = useState('');

  // Initialize tab validation hook
  const { validateTab, getTabValidationMessage, isTabAccessible } = useTabValidation();

  // Define tab order
  const tabOrder = ['project', 'glass', 'solar', 'partitions', 'conditions', 'internal', 'ventilation', 'adp', 'unit-selection'];
  const currentIndex = tabOrder.indexOf(currentTab);
  const isFirstTab = currentIndex === 0;
  const isLastTab = currentIndex === tabOrder.length - 1;

  // Validate current tab
  const currentTabValidation = validateTab(currentTab, values);
  const isCurrentTabValid = currentTabValidation.isValid;

  const handlePrevious = () => {
    if (!isFirstTab) {
      const previousTab = tabOrder[currentIndex - 1];
      setCurrentTab(previousTab);
      setTabValidationMessage('');
    }
  };

  const handleNext = useCallback(() => {
    if (!isLastTab) {
      // Validate current tab before proceeding
      const validation = validateTab(currentTab, values);

      if (!validation.isValid) {
        setTabValidationMessage(getTabValidationMessage(validation));
        return;
      }

      // For optional tabs (glass, solar, partitions), auto-set default values to 0
      if (['glass', 'solar', 'partitions'].includes(currentTab)) {
        const optionalFields = getOptionalFieldsForTab(currentTab);
        optionalFields.forEach(field => {
          if (!values[field] || values[field] === '') {
            onValueChange(field, '0');
          }
        });
      }

      // Mark current tab as completed
      if (!completedTabs.includes(currentTab)) {
        setCompletedTabs(prev => [...prev, currentTab]);
      }

      const nextTab = tabOrder[currentIndex + 1];
      setCurrentTab(nextTab);
      setTabValidationMessage('');
    }
  }, [currentTab, values, completedTabs, currentIndex, isLastTab, validateTab, getTabValidationMessage, onValueChange]);

  const handleTabChange = useCallback((tabValue: string) => {
    // Only allow navigation to the next tab or previous completed tabs
    const currentIndex = tabOrder.indexOf(currentTab);
    const targetIndex = tabOrder.indexOf(tabValue);

    // Allow going back to any previous tab
    if (targetIndex < currentIndex) {
      setCurrentTab(tabValue);
      setTabValidationMessage('');
      return;
    }

    // For forward navigation, only allow the immediate next tab
    if (targetIndex === currentIndex + 1) {
      // Validate current tab before proceeding
      const validation = validateTab(currentTab, values);

      if (!validation.isValid) {
        setTabValidationMessage(getTabValidationMessage(validation));
        return;
      }

      // Mark current tab as completed
      if (!completedTabs.includes(currentTab)) {
        setCompletedTabs(prev => [...prev, currentTab]);
      }

      setCurrentTab(tabValue);
      setTabValidationMessage('');
      return;
    }

    // Block all other navigation attempts
    if (targetIndex > currentIndex + 1) {
      const validation = validateTab(currentTab, values);
      if (!validation.isValid) {
        setTabValidationMessage(getTabValidationMessage(validation));
      } else {
        setTabValidationMessage('Please complete the current tab and use the Next button to proceed.');
      }
      return;
    }
  }, [currentTab, completedTabs, values, tabOrder, validateTab, getTabValidationMessage]);

  // Check if a tab is completed
  const isTabCompleted = (tabValue: string) => {
    return completedTabs.includes(tabValue);
  };

  // Get optional fields for each tab that should be auto-set to 0
  const getOptionalFieldsForTab = (tabKey: string): (keyof HvacFormData)[] => {
    switch (tabKey) {
      case 'glass':
        return ['nGlass', 'neGlass', 'eGlass', 'seGlass', 'sGlass', 'swGlass', 'wGlass', 'nwGlass', 'skyLight'];
      case 'solar':
        return [
          'nTransGainWallGlass', 'neTransGainWallGlass', 'eTransGainWallGlass', 'seTransGainWallGlass',
          'sTransGainWallGlass', 'swTransGainWallGlass', 'wTransGainWallGlass', 'nwTransGainWallGlass',
          'roofSun', 'roofShaded',
          'nTransGainWallGlassLength', 'nTransGainWallGlassWidth', 'neTransGainWallGlassLength', 'neTransGainWallGlassWidth',
          'eTransGainWallGlassLength', 'eTransGainWallGlassWidth', 'seTransGainWallGlassLength', 'seTransGainWallGlassWidth',
          'sTransGainWallGlassLength', 'sTransGainWallGlassWidth', 'swTransGainWallGlassLength', 'swTransGainWallGlassWidth',
          'wTransGainWallGlassLength', 'wTransGainWallGlassWidth', 'nwTransGainWallGlassLength', 'nwTransGainWallGlassWidth',
          'roofSunLength', 'roofSunWidth', 'roofShadedLength', 'roofShadedWidth'
        ];
      case 'partitions':
        return [
          'partition', 'partitionNorthLength', 'partitionNorthWidth', 'partitionSouthLength', 'partitionSouthWidth',
          'partitionEastLength', 'partitionEastWidth', 'partitionWestLength', 'partitionWestWidth'
        ];
      default:
        return [];
    }
  };

  return (
    <Tabs value={currentTab} onValueChange={handleTabChange} className="w-full">
      {/* Backend validation errors banner */}
      {backendValidationErrors && Object.keys(backendValidationErrors).length > 0 && (
        <Alert className="mb-4 border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10">
          <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
          <AlertDescription className="text-red-800 dark:text-red-400">
            <div className="font-semibold mb-2">Validation Errors from Server:</div>
            <ul className="list-disc list-inside space-y-1">
              {Object.entries(backendValidationErrors).map(([field, message]) => (
                <li key={field} className="text-sm">
                  <span className="font-medium">{field.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}:</span> {message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Progress indicator */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm text-gray-600 dark:text-muted-foreground mb-2">
          <span className="font-medium">Step {currentIndex + 1} of {tabOrder.length}</span>
          <span className="font-semibold text-blue-600">{Math.round(((currentIndex + 1) / tabOrder.length) * 100)}% Complete</span>
        </div>
        <div className="w-full bg-gray-200 dark:bg-muted/50 rounded-full h-2 overflow-hidden transition-all duration-200 hover:shadow-inner">
          <div
            className="bg-gradient-to-r from-blue-500 to-blue-600 h-2 rounded-full transition-all duration-500 ease-out shadow-sm hover:shadow-md"
            style={{ width: `${((currentIndex + 1) / tabOrder.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Validation message */}
      {tabValidationMessage && (
        <Alert className="mb-4 border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10">
          <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
          <AlertDescription className="text-red-800 dark:text-red-400">
            {tabValidationMessage}
          </AlertDescription>
        </Alert>
      )}

      <TabsList className="grid w-full grid-cols-3 sm:grid-cols-5 md:grid-cols-9">
        <TabsTrigger
          value="project"
          disabled={false}
          className={`flex items-center gap-1 text-xs lg:text-sm transition-all duration-200 ${'hover:scale-105 hover:shadow-md hover:bg-blue-50 dark:hover:bg-blue-500/10 data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-blue-500/20 data-[state=active]:shadow-lg'
            }`}
        >
          {isTabCompleted('project') ? (
            <Check className="h-3 w-3 lg:h-4 lg:w-4 text-green-600 transition-colors duration-200" />
          ) : (
            <Building2 className="h-3 w-3 lg:h-4 lg:w-4 transition-colors duration-200 hover:text-blue-600" />
          )}
          <span className="hidden sm:inline transition-colors duration-200">Project</span>
        </TabsTrigger>
        <TabsTrigger
          value="glass"
          disabled={tabOrder.indexOf('glass') > tabOrder.indexOf(currentTab) + 1}
          className={`flex items-center gap-1 text-xs lg:text-sm transition-all duration-200 ${tabOrder.indexOf('glass') <= tabOrder.indexOf(currentTab) + 1
              ? 'hover:scale-105 hover:shadow-md hover:bg-blue-50 dark:hover:bg-blue-500/10 data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-blue-500/20 data-[state=active]:shadow-lg'
              : 'opacity-50 cursor-not-allowed'
            }`}
        >
          {isTabCompleted('glass') ? (
            <Check className="h-3 w-3 lg:h-4 lg:w-4 text-green-600 transition-colors duration-200" />
          ) : tabOrder.indexOf('glass') > tabOrder.indexOf(currentTab) + 1 ? (
            <Lock className="h-3 w-3 lg:h-4 lg:w-4 text-gray-400" />
          ) : (
            <Square className="h-3 w-3 lg:h-4 lg:w-4 transition-colors duration-200 hover:text-blue-600" />
          )}
          <span className="hidden sm:inline transition-colors duration-200">Glass</span>
        </TabsTrigger>
        <TabsTrigger
          value="solar"
          disabled={tabOrder.indexOf('solar') > tabOrder.indexOf(currentTab) + 1}
          className={`flex items-center gap-1 text-xs lg:text-sm transition-all duration-200 ${tabOrder.indexOf('solar') <= tabOrder.indexOf(currentTab) + 1
              ? 'hover:scale-105 hover:shadow-md hover:bg-blue-50 dark:hover:bg-blue-500/10 data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-blue-500/20 data-[state=active]:shadow-lg'
              : 'opacity-50 cursor-not-allowed'
            }`}
        >
          {isTabCompleted('solar') ? (
            <Check className="h-3 w-3 lg:h-4 lg:w-4 text-green-600 transition-colors duration-200" />
          ) : tabOrder.indexOf('solar') > tabOrder.indexOf(currentTab) + 1 ? (
            <Lock className="h-3 w-3 lg:h-4 lg:w-4 text-gray-400" />
          ) : (
            <Sun className="h-3 w-3 lg:h-4 lg:w-4 transition-colors duration-200 hover:text-blue-600" />
          )}
          <span className="hidden sm:inline transition-colors duration-200">Solar</span>
        </TabsTrigger>
        <TabsTrigger
          value="partitions"
          disabled={tabOrder.indexOf('partitions') > tabOrder.indexOf(currentTab) + 1}
          className={`flex items-center gap-1 text-xs lg:text-sm transition-all duration-200 ${tabOrder.indexOf('partitions') <= tabOrder.indexOf(currentTab) + 1
              ? 'hover:scale-105 hover:shadow-md hover:bg-blue-50 dark:hover:bg-blue-500/10 data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-blue-500/20 data-[state=active]:shadow-lg'
              : 'opacity-50 cursor-not-allowed'
            }`}
        >
          {isTabCompleted('partitions') ? (
            <Check className="h-3 w-3 lg:h-4 lg:w-4 text-green-600 transition-colors duration-200" />
          ) : tabOrder.indexOf('partitions') > tabOrder.indexOf(currentTab) + 1 ? (
            <Lock className="h-3 w-3 lg:h-4 lg:w-4 text-gray-400" />
          ) : (
            <Square className="h-3 w-3 lg:h-4 lg:w-4 transition-colors duration-200 hover:text-blue-600" />
          )}
          <span className="hidden sm:inline transition-colors duration-200">Partitions</span>
        </TabsTrigger>
        <TabsTrigger
          value="conditions"
          disabled={tabOrder.indexOf('conditions') > tabOrder.indexOf(currentTab) + 1}
          className={`flex items-center gap-1 text-xs lg:text-sm transition-all duration-200 ${tabOrder.indexOf('conditions') <= tabOrder.indexOf(currentTab) + 1
              ? 'hover:scale-105 hover:shadow-md hover:bg-blue-50 dark:hover:bg-blue-500/10 data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-blue-500/20 data-[state=active]:shadow-lg'
              : 'opacity-50 cursor-not-allowed'
            }`}
        >
          {isTabCompleted('conditions') ? (
            <Check className="h-3 w-3 lg:h-4 lg:w-4 text-green-600 transition-colors duration-200" />
          ) : tabOrder.indexOf('conditions') > tabOrder.indexOf(currentTab) + 1 ? (
            <Lock className="h-3 w-3 lg:h-4 lg:w-4 text-gray-400" />
          ) : (
            <Thermometer className="h-3 w-3 lg:h-4 lg:w-4 transition-colors duration-200 hover:text-blue-600" />
          )}
          <span className="hidden sm:inline transition-colors duration-200">Conditions</span>
        </TabsTrigger>
        <TabsTrigger
          value="internal"
          disabled={tabOrder.indexOf('internal') > tabOrder.indexOf(currentTab) + 1}
          className={`flex items-center gap-1 text-xs lg:text-sm transition-all duration-200 ${tabOrder.indexOf('internal') <= tabOrder.indexOf(currentTab) + 1
              ? 'hover:scale-105 hover:shadow-md hover:bg-blue-50 dark:hover:bg-blue-500/10 data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-blue-500/20 data-[state=active]:shadow-lg'
              : 'opacity-50 cursor-not-allowed'
            }`}
        >
          {isTabCompleted('internal') ? (
            <Check className="h-3 w-3 lg:h-4 lg:w-4 text-green-600 transition-colors duration-200" />
          ) : tabOrder.indexOf('internal') > tabOrder.indexOf(currentTab) + 1 ? (
            <Lock className="h-3 w-3 lg:h-4 lg:w-4 text-gray-400" />
          ) : (
            <Users className="h-3 w-3 lg:h-4 lg:w-4 transition-colors duration-200 hover:text-blue-600" />
          )}
          <span className="hidden sm:inline transition-colors duration-200">Internal</span>
        </TabsTrigger>
        <TabsTrigger
          value="ventilation"
          disabled={tabOrder.indexOf('ventilation') > tabOrder.indexOf(currentTab) + 1}
          className={`flex items-center gap-1 text-xs lg:text-sm transition-all duration-200 ${tabOrder.indexOf('ventilation') <= tabOrder.indexOf(currentTab) + 1
              ? 'hover:scale-105 hover:shadow-md hover:bg-blue-50 dark:hover:bg-blue-500/10 data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-blue-500/20 data-[state=active]:shadow-lg'
              : 'opacity-50 cursor-not-allowed'
            }`}
        >
          {isTabCompleted('ventilation') ? (
            <Check className="h-3 w-3 lg:h-4 lg:w-4 text-green-600 transition-colors duration-200" />
          ) : tabOrder.indexOf('ventilation') > tabOrder.indexOf(currentTab) + 1 ? (
            <Lock className="h-3 w-3 lg:h-4 lg:w-4 text-gray-400" />
          ) : (
            <Wind className="h-3 w-3 lg:h-4 lg:w-4 transition-colors duration-200 hover:text-blue-600" />
          )}
          <span className="hidden sm:inline transition-colors duration-200">Ventilation</span>
        </TabsTrigger>
        <TabsTrigger
          value="adp"
          disabled={tabOrder.indexOf('adp') > tabOrder.indexOf(currentTab) + 1}
          className={`flex items-center gap-1 text-xs lg:text-sm transition-all duration-200 ${tabOrder.indexOf('adp') <= tabOrder.indexOf(currentTab) + 1
              ? 'hover:scale-105 hover:shadow-md hover:bg-blue-50 dark:hover:bg-blue-500/10 data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-blue-500/20 data-[state=active]:shadow-lg'
              : 'opacity-50 cursor-not-allowed'
            }`}
        >
          {isTabCompleted('adp') ? (
            <Check className="h-3 w-3 lg:h-4 lg:w-4 text-green-600 transition-colors duration-200" />
          ) : tabOrder.indexOf('adp') > tabOrder.indexOf(currentTab) + 1 ? (
            <Lock className="h-3 w-3 lg:h-4 lg:w-4 text-gray-400" />
          ) : (
            <Settings className="h-3 w-3 lg:h-4 lg:w-4 transition-colors duration-200 hover:text-blue-600" />
          )}
          <span className="hidden sm:inline transition-colors duration-200">ADP</span>
        </TabsTrigger>
        <TabsTrigger
          value="unit-selection"
          disabled={tabOrder.indexOf('unit-selection') > tabOrder.indexOf(currentTab) + 1}
          className={`flex items-center gap-1 text-xs lg:text-sm transition-all duration-200 ${tabOrder.indexOf('unit-selection') <= tabOrder.indexOf(currentTab) + 1
              ? 'hover:scale-105 hover:shadow-md hover:bg-blue-50 dark:hover:bg-blue-500/10 data-[state=active]:bg-blue-100 dark:data-[state=active]:bg-blue-500/20 data-[state=active]:shadow-lg'
              : 'opacity-50 cursor-not-allowed'
            }`}
        >
          {isTabCompleted('unit-selection') ? (
            <Check className="h-3 w-3 lg:h-4 lg:w-4 text-green-600 transition-colors duration-200" />
          ) : tabOrder.indexOf('unit-selection') > tabOrder.indexOf(currentTab) + 1 ? (
            <Lock className="h-3 w-3 lg:h-4 lg:w-4 text-gray-400" />
          ) : (
            <Settings className="h-3 w-3 lg:h-4 lg:w-4 transition-colors duration-200 hover:text-blue-600" />
          )}
          <span className="hidden sm:inline transition-colors duration-200">Unit</span>
        </TabsTrigger>
      </TabsList>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <TabsContent value="project" className="space-y-6">
          <ProjectInfoSection
            register={register}
            errors={errors}
            values={values}
            onValueChange={onValueChange}
            unitSystem={unitSystem}
          />
        </TabsContent>

        <TabsContent value="glass" className="space-y-6">
          <GlassAreasSection
            register={register}
            errors={errors}
            values={values}
            onValueChange={onValueChange}
            unitSystem={unitSystem}
          />
        </TabsContent>

        <TabsContent value="solar" className="space-y-6">
          <SolarGainWallSection
            register={register}
            errors={errors}
            values={values}
            onValueChange={onValueChange}
            unitSystem={unitSystem}
          />
        </TabsContent>

        <TabsContent value="partitions" className="space-y-6">
          <GainExceptWallSection
            register={register}
            errors={errors}
            values={values}
            onValueChange={onValueChange}
            unitSystem={unitSystem}
          />
        </TabsContent>

        <TabsContent value="conditions" className="space-y-6">
          <ConditionsSection
            register={register}
            errors={errors}
            values={values}
            onValueChange={onValueChange}
            unitSystem={unitSystem}
          />
        </TabsContent>

        <TabsContent value="internal" className="space-y-6">
          <InternalHeatSection
            register={register}
            errors={errors}
            values={values}
            onValueChange={onValueChange}
            unitSystem={unitSystem}
          />
        </TabsContent>

        <TabsContent value="ventilation" className="space-y-6">
          <FreshAirSection
            register={register}
            errors={errors}
            values={values}
            onValueChange={onValueChange}
          />
        </TabsContent>

        <TabsContent value="adp" className="space-y-6">
          <ADPSection
            register={register}
            errors={errors}
            values={values}
            onValueChange={onValueChange}
            unitSystem={unitSystem}
          />
        </TabsContent>

        <TabsContent value="unit-selection" className="space-y-6">
          <UnitSelectionSection
            register={register}
            errors={errors}
            values={values}
            onValueChange={onValueChange}
          />
        </TabsContent>

        {/* Action Buttons */}
        <Card className="transition-all duration-200 hover:shadow-lg">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
              {/* Left side - Navigation buttons */}
              <div className="flex gap-2">
                {!isFirstTab && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePrevious}
                    disabled={isCalculating}
                    className="group min-w-[120px] relative overflow-hidden transition-all duration-300 hover:scale-110 hover:shadow-xl hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 dark:hover:from-blue-500/10 dark:hover:to-indigo-500/10 hover:border-blue-400 hover:text-blue-800 dark:hover:text-blue-400 hover:-translate-y-1 disabled:hover:scale-100 disabled:hover:shadow-none disabled:hover:bg-transparent disabled:hover:translate-y-0"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <ChevronLeft className="relative z-10 mr-2 h-4 w-4 transition-all duration-300 group-hover:-translate-x-2 group-hover:scale-110" />
                    <span className="relative z-10 font-medium">Previous</span>
                  </Button>
                )}
                {!isLastTab && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleNext}
                    disabled={isCalculating || !isCurrentTabValid}
                    className="group min-w-[120px] relative overflow-hidden transition-all duration-300 hover:scale-110 hover:shadow-xl hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 dark:hover:from-blue-500/10 dark:hover:to-indigo-500/10 hover:border-blue-400 hover:text-blue-800 dark:hover:text-blue-400 hover:-translate-y-1 disabled:hover:scale-100 disabled:hover:shadow-none disabled:hover:bg-transparent disabled:hover:translate-y-0"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <span className="relative z-10 font-medium">Next</span>
                    <ChevronRight className="relative z-10 ml-2 h-4 w-4 transition-all duration-300 group-hover:translate-x-2 group-hover:scale-110" />
                  </Button>
                )}
              </div>

              {/* Right side - Action buttons */}
              <div className="flex flex-col sm:flex-row gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onReset}
                  disabled={isCalculating}
                  className="min-w-[120px] transition-all duration-200 hover:scale-105 hover:shadow-md hover:bg-red-50 dark:hover:bg-red-500/10 hover:border-red-300 dark:hover:border-red-500/30 hover:text-red-700 dark:hover:text-red-400 disabled:hover:scale-100 disabled:hover:shadow-none disabled:hover:bg-transparent"
                >
                  Reset Form
                </Button>
                {onQuickSave && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={onQuickSave}
                    disabled={isCalculating}
                    className="min-w-[120px] transition-all duration-200 hover:scale-105 hover:shadow-md hover:bg-green-50 dark:hover:bg-green-500/10 hover:border-green-300 dark:hover:border-green-500/30 hover:text-green-700 dark:hover:text-green-400 disabled:hover:scale-100 disabled:hover:shadow-none disabled:hover:bg-transparent"
                  >
                    {isCalculating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <FileText className="mr-2 h-4 w-4 transition-transform duration-200 hover:rotate-12" />
                        Save
                      </>
                    )}
                  </Button>
                )}
                {/* Only show Calculate button on the last tab */}
                {isLastTab && (
                  <Button
                    type="submit"
                    disabled={isCalculating}
                    className="min-w-[120px] transition-all duration-200 hover:scale-105 hover:shadow-lg hover:bg-gradient-to-r hover:from-blue-600 hover:to-blue-700 hover:shadow-blue-500/25 disabled:hover:scale-100 disabled:hover:shadow-none"
                  >
                    {isCalculating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Calculating...
                      </>
                    ) : (
                      <>
                        <Calculator className="mr-2 h-4 w-4 transition-transform duration-200 hover:rotate-12" />
                        Calculate
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </form>
    </Tabs>
  );
};

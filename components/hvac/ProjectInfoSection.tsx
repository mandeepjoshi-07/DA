'use client';

import React from 'react';
import { UseFormRegister, FieldErrors } from 'react-hook-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BaseInput } from './BaseInput';
import { HvacFormData } from '@/types/hvac-calculator';
import { Building2, Calendar, MapPin } from 'lucide-react';
import { UnitSystem } from '@/lib/constants/preferences';
import { getAreaUnitLabel, getVolumeUnitLabel, getLengthUnitLabel } from '@/lib/utils/unit-utils';
import { usePreferences } from '@/lib/contexts/preferences-context';
import { DatePicker } from '@/components/ui/date-picker';

const strToDate = (s: any) => {
  if (!s) return undefined;
  if (s instanceof Date) return s;
  return new Date(s.includes("T") ? s : s + "T12:00:00");
};
const dateToStr = (d: Date | undefined) => d ? d.toISOString().split("T")[0] : "";

interface ProjectInfoSectionProps {
  register: UseFormRegister<HvacFormData>;
  errors: FieldErrors<HvacFormData>;
  values: HvacFormData;
  onValueChange: (field: keyof HvacFormData, value: string) => void;
  unitSystem?: UnitSystem;
}

export const ProjectInfoSection: React.FC<ProjectInfoSectionProps> = ({
  register,
  errors,
  values,
  onValueChange,
  unitSystem = UnitSystem.IMPERIAL,
}) => {
  const { getDatePlaceholder } = usePreferences();
  const getLengthUnit = () => getLengthUnitLabel(unitSystem);
  const getAreaUnit = () => getAreaUnitLabel(unitSystem);
  const getVolumeUnit = () => getVolumeUnitLabel(unitSystem);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-blue-600" />
          Project Information
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Project Name */}
          <BaseInput
            label="Project Name"
            name="projectName"
            value={values.projectName || ''}
            onChange={() => { }} // Read-only field
            error={errors.projectName?.message}
            type="text"
            placeholder="Enter project name"
            required={true}
            readOnly={true}
          />

          {/* Space Name */}
          <BaseInput
            label="Space Name"
            name="space_name"
            value={values.space_name || ''}
            onChange={(value) => onValueChange('space_name', value)}
            error={errors.space_name?.message}
            type="text"
            placeholder="Enter space name"
            required={true}
          />

          {/* Date */}
          <div className="space-y-2 flex flex-col justify-end">
            <label htmlFor="date" className="text-sm font-medium mb-1">
              Date
              <span className="text-red-500 ml-1">*</span>
            </label>
            <DatePicker
              value={strToDate(values.date)}
              onChange={(d) => {
                const str = dateToStr(d);
                console.log('Date input changed:', str);
                onValueChange('date', str);
              }}
              className={errors.date ? 'border-red-500' : ''}
            />
            {errors.date && (
              <p className="text-sm text-red-500">{errors.date.message}</p>
            )}
          </div>

          {/* Revision */}
          <BaseInput
            label="Revision"
            name="rev"
            value={values.rev || ''}
            onChange={(value) => onValueChange('rev', value)}
            error={errors.rev?.message}
            type="text"
            placeholder="Enter revision (optional)"
            required={false}
          />
        </div>

        {/* Space Dimensions */}
        <div className="border-t pt-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <MapPin className="h-5 w-5 text-green-600" />
            Space Dimensions
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Width */}
            <BaseInput
              label="Width"
              name="area_width"
              value={values.area_width || ''}
              onChange={(value) => onValueChange('area_width', value)}
              error={errors.area_width?.message}
              type="number"
              unit={getLengthUnit()}
              placeholder="0.00"
              required={true}
            />

            {/* Length */}
            <BaseInput
              label="Length"
              name="area_length"
              value={values.area_length || ''}
              onChange={(value) => onValueChange('area_length', value)}
              error={errors.area_length?.message}
              type="number"
              unit={getLengthUnit()}
              placeholder="0.00"
              required={true}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Area (calculated) */}
            <BaseInput
              label="Area"
              name="size_sqrft"
              value={values.size_sqrft || ''}
              onChange={() => { }} // Auto-calculated
              error={errors.size_sqrft?.message}
              type="number"
              unit={getAreaUnit()}
              placeholder="0.00"
              required={true}
              readOnly={true}
            />

            {/* Height */}
            <BaseInput
              label="Height"
              name="height"
              value={values.height || ''}
              onChange={(value) => onValueChange('height', value)}
              error={errors.height?.message}
              type="number"
              unit={getLengthUnit()}
              placeholder="0.00"
              required={true}
            />

            {/* Volume (calculated) */}
            <BaseInput
              label="Volume"
              name="size_cuft"
              value={values.size_cuft || ''}
              onChange={() => { }} // Auto-calculated
              error={errors.size_cuft?.message}
              type="number"
              unit={getVolumeUnit()}
              placeholder="0"
              required={false}
              readOnly={true}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

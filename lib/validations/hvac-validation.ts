// HVAC Calculator Validation Schemas
// Based on Hvaccalculator.md requirements

import { z } from 'zod';
import { VALIDATION_LIMITS } from '../constants/hvac-constants';

// Base validation schema for HVAC input data (without refine for pick operations)
export const hvacInputBaseSchema = z.object({
  // Basic project information
  projectName: z.string()
    .min(1, 'Project name is required')
    .max(100, 'Project name must not exceed 100 characters'),
  
  space_name: z.string()
    .min(1, 'Space name is required')
    .max(100, 'Space name must not exceed 100 characters'),
  
  area_width: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  area_length: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  size_sqrft: z.number()
    .min(0, 'Size must be positive')
    .refine((val) => isFinite(val), 'Size must be a valid number'),

  size_cuft: z.number()
    .min(0, 'Volume must be positive'),
  
  height: z.number()
    .min(0, 'Height must be positive')
    .max(VALIDATION_LIMITS.MAX_HEIGHT, `Height must not exceed ${VALIDATION_LIMITS.MAX_HEIGHT}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  date: z.string()
    .min(1, 'Date is required')
    .refine((val) => {
      const date = new Date(val);
      return !isNaN(date.getTime());
    }, 'Please enter a valid date'),
  rev: z.string().optional(),

  // Glass areas (sq ft) - all required with decimal validation
  nGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  neGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  eGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  seGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  sGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  swGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  wGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  nwGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  skyLight: z.number()
    .min(0, 'Sky light area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Sky light area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Glass length and width fields (ft) for auto-calculation
  nGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  nGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  neGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  neGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  eGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  eGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  seGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  seGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  sGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  sGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  swGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  swGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  wGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  wGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  nwGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  nwGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  skyLightLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  skyLightWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Solar gain wall glass areas (sq ft)
  nTransGainWallGlass: z.number()
    .min(0, 'Wall glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Wall glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  neTransGainWallGlass: z.number()
    .min(0, 'Wall glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Wall glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  eTransGainWallGlass: z.number()
    .min(0, 'Wall glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Wall glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  seTransGainWallGlass: z.number()
    .min(0, 'Wall glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Wall glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  sTransGainWallGlass: z.number()
    .min(0, 'Wall glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Wall glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  swTransGainWallGlass: z.number()
    .min(0, 'Wall glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Wall glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  wTransGainWallGlass: z.number()
    .min(0, 'Wall glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Wall glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  nwTransGainWallGlass: z.number()
    .min(0, 'Wall glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Wall glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Solar gain wall glass length and width fields (ft)
  nTransGainWallGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  nTransGainWallGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  neTransGainWallGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  neTransGainWallGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  eTransGainWallGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  eTransGainWallGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  seTransGainWallGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  seTransGainWallGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  sTransGainWallGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  sTransGainWallGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  swTransGainWallGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  swTransGainWallGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  wTransGainWallGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  wTransGainWallGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  nwTransGainWallGlassLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  nwTransGainWallGlassWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Roof areas (sq ft)
  roofSun: z.number()
    .min(0, 'Roof area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Roof area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roofShaded: z.number()
    .min(0, 'Roof area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Roof area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Roof length and width fields (ft)
  roofSunLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roofSunWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roofShadedLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roofShadedWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Gain except wall areas (sq ft)
  partition: z.number()
    .min(0, 'Partition area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Partition area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Partition length and width fields for each direction (ft)
  partitionNorthLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  partitionNorthWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  partitionSouthLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  partitionSouthWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  partitionEastLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  partitionEastWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  partitionWestLength: z.number()
    .min(0, 'Length must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Length must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  partitionWestWidth: z.number()
    .min(0, 'Width must be positive')
    .max(VALIDATION_LIMITS.MAX_DIMENSION, `Width must not exceed ${VALIDATION_LIMITS.MAX_DIMENSION}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Glass transmission areas (sq ft)
  transNGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  transNeGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  transEGlass: z.number()
    .min(0, 'Glass area must be positive')
    .max(VALIDATION_LIMITS.MAX_AREA, `Glass area must not exceed ${VALIDATION_LIMITS.MAX_AREA}`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Conditions - Summer
  outside: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  room: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideWb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomWb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideRh: z.number()
    .min(0, 'Relative humidity must be positive')
    .max(100, 'Relative humidity must not exceed 100%')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomRh: z.number()
    .min(0, 'Relative humidity must be positive')
    .max(100, 'Relative humidity must not exceed 100%')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideDp: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomDp: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideGr: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomGr: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Summer Differences (calculated, read-only)
  summerDbDiff: z.number().optional(),
  summerWbDiff: z.number().optional(),
  summerRhDiff: z.number().optional(),
  summerDpDiff: z.number().optional(),
  summerGrDiff: z.number().optional(),

  // Conditions - Winter
  outsideWinterDb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideWinterWb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideWinterRh: z.number()
    .min(0, 'Relative humidity must be positive')
    .max(100, 'Relative humidity must not exceed 100%')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideWinterDp: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideWinterGr: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomWinterDb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomWinterWb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomWinterRh: z.number()
    .min(0, 'Relative humidity must be positive')
    .max(100, 'Relative humidity must not exceed 100%')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomWinterDp: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomWinterGr: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Winter Differences (calculated, read-only)
  winterDbDiff: z.number().optional(),
  winterWbDiff: z.number().optional(),
  winterRhDiff: z.number().optional(),
  winterDpDiff: z.number().optional(),
  winterGrDiff: z.number().optional(),

  // Conditions - Monsoon
  outsideMonsoonDb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideMonsoonWb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideMonsoonRh: z.number()
    .min(0, 'Relative humidity must be positive')
    .max(100, 'Relative humidity must not exceed 100%')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideMonsoonDp: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  outsideMonsoonGr: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomMonsoonDb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomMonsoonWb: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomMonsoonRh: z.number()
    .min(0, 'Relative humidity must be positive')
    .max(100, 'Relative humidity must not exceed 100%')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomMonsoonDp: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  roomMonsoonGr: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Temperature must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Monsoon Differences (calculated, read-only)
  monsoonDbDiff: z.number().optional(),
  monsoonWbDiff: z.number().optional(),
  monsoonRhDiff: z.number().optional(),
  monsoonDpDiff: z.number().optional(),
  monsoonGrDiff: z.number().optional(),

  // Internal heat sources
  occupancy: z.number()
    .min(0, 'Occupancy must be 0 or greater')
    .max(VALIDATION_LIMITS.MAX_OCCUPANCY, `Occupancy must not exceed ${VALIDATION_LIMITS.MAX_OCCUPANCY} people`)
    .int('Occupancy must be an integer'),

  lighting: z.number()
    .min(0, 'Lighting Load must be 0 or greater'),
  
  eqLoad: z.number()
    .min(0, 'Equipment load must be positive')
    .max(VALIDATION_LIMITS.MAX_EQUIPMENT_LOAD, `Equipment load must not exceed ${VALIDATION_LIMITS.MAX_EQUIPMENT_LOAD} kW`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  utility: z.string()
    .min(1, 'Utility type is required'),

  sensibleHeat: z.number()
    .min(0, 'Sensible heat must be positive')
    .max(1000, 'Sensible heat must not exceed 1000')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  latentHeat: z.number()
    .min(0, 'Latent heat must be positive')
    .max(1000, 'Latent heat must not exceed 1000')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Fresh air and ventilation
  freshAir: z.number()
    .min(0, 'Fresh air must be positive')
    .max(VALIDATION_LIMITS.MAX_FRESH_AIR, `Fresh air must not exceed ${VALIDATION_LIMITS.MAX_FRESH_AIR} CFM/person`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),
  
  AirChange: z.number()
    .min(0, 'Air change must be positive')
    .max(VALIDATION_LIMITS.MAX_AIR_CHANGE, `Air change must not exceed ${VALIDATION_LIMITS.MAX_AIR_CHANGE} ACH`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // ADP (Apparatus Dew Point)
  selected: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Selected ADP must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  indicated: z.number()
    .min(VALIDATION_LIMITS.MIN_TEMPERATURE, `Indicated ADP must be at least ${VALIDATION_LIMITS.MIN_TEMPERATURE}°F`)
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), 'Only up to 2 decimal places are allowed'),

  // Per-row factor fields (optional — Zod must not strip these)
  nGlassFactor: z.number().optional(),
  neGlassFactor: z.number().optional(),
  eGlassFactor: z.number().optional(),
  seGlassFactor: z.number().optional(),
  sGlassFactor: z.number().optional(),
  swGlassFactor: z.number().optional(),
  wGlassFactor: z.number().optional(),
  nwGlassFactor: z.number().optional(),
  skyLightFactor: z.number().optional(),

  nWallFactor: z.number().optional(),
  neWallFactor: z.number().optional(),
  eWallFactor: z.number().optional(),
  seWallFactor: z.number().optional(),
  sWallFactor: z.number().optional(),
  swWallFactor: z.number().optional(),
  wWallFactor: z.number().optional(),
  nwWallFactor: z.number().optional(),

  roofSunFactor: z.number().optional(),
  roofShadedFactor: z.number().optional(),

  allGlassFactor: z.number().optional(),
  partitionFactor: z.number().optional(),
  ceilingFactor: z.number().optional(),
  floorFactor: z.number().optional(),

  // Floor & Unit Selection
  floorName: z.string().optional(),
  proposedUnit: z.string().optional(),
  glassType: z.string().optional(),
  selectedTR: z.number().optional(),
  selectedCFM: z.number().optional(),
  selectedHP: z.number().optional(),
  totalTR: z.number().optional(),
  totalCFM: z.number().optional(),
  totalHP: z.number().optional(),
  iduHP: z.number().optional(),
  oduHP: z.number().optional(),
});

// Full schema with conditional validation
export const hvacInputSchema = hvacInputBaseSchema.refine((data) => {
  // If utility is "other", sensibleHeat and latentHeat must be provided and greater than 0
  if (data.utility === 'other') {
    return data.sensibleHeat > 0 && data.latentHeat > 0;
  }
  return true;
}, {
  message: 'When utility type is "Other", both Sensible Heat and Latent Heat must be provided and greater than 0',
  path: ['sensibleHeat', 'latentHeat']
});

// Create a partial schema for form initialization
export const hvacInputPartialSchema = hvacInputBaseSchema.partial();

// Validation schema for form sections
export const basicInfoSchema = hvacInputBaseSchema.pick({
  projectName: true,
  space_name: true,
  size_sqrft: true,
  height: true,
  date: true,
  rev: true,
});

export const glassAreasSchema = hvacInputBaseSchema.pick({
  nGlass: true,
  neGlass: true,
  eGlass: true,
  seGlass: true,
  sGlass: true,
  swGlass: true,
  wGlass: true,
  nwGlass: true,
  skyLight: true,
});

export const solarGainWallSchema = hvacInputBaseSchema.pick({
  nTransGainWallGlass: true,
  neTransGainWallGlass: true,
  eTransGainWallGlass: true,
  seTransGainWallGlass: true,
  sTransGainWallGlass: true,
  swTransGainWallGlass: true,
  wTransGainWallGlass: true,
  nwTransGainWallGlass: true,
  roofSun: true,
  roofShaded: true,
});

export const gainExceptWallSchema = hvacInputBaseSchema.pick({
  partition: true,
});

export const conditionsSchema = hvacInputBaseSchema.pick({
  outside: true,
  room: true,
  outsideGr: true,
  roomGr: true,
});

export const internalHeatSchema = hvacInputBaseSchema.pick({
  occupancy: true,
  lighting: true,
  eqLoad: true,
});

export const freshAirSchema = hvacInputBaseSchema.pick({
  freshAir: true,
  AirChange: true,
});

export const adpSchema = hvacInputBaseSchema.pick({
  selected: true,
  indicated: true,
});

// Custom validation functions
export const validateDecimalPlaces = (value: number, maxPlaces: number = 2): boolean => {
  const regex = new RegExp(`^\\d+(\\.\\d{1,${maxPlaces}})?$`);
  return regex.test(value.toString());
};

export const validateInteger = (value: number): boolean => {
  return Number.isInteger(value);
};

export const validateTemperatureRange = (value: number): boolean => {
  return value >= VALIDATION_LIMITS.MIN_TEMPERATURE && value <= VALIDATION_LIMITS.MAX_TEMPERATURE;
};

export const validateAreaRange = (value: number): boolean => {
  return value >= 0 && value <= VALIDATION_LIMITS.MAX_AREA;
};

// Form validation helpers
export const getFieldError = (errors: any, fieldName: string): string | undefined => {
  return errors[fieldName]?.message;
};

export const hasFieldError = (errors: any, fieldName: string): boolean => {
  return !!errors[fieldName];
};

// Input validation for real-time feedback
export const validateNumericInput = (value: string, allowDecimals: boolean = true): boolean => {
  if (allowDecimals) {
    return /^\d*\.?\d*$/.test(value);
  }
  return /^\d*$/.test(value);
};

export const validateDecimalInput = (value: string, maxDecimalPlaces: number = 2): boolean => {
  const regex = new RegExp(`^\\d*\\.?\\d{0,${maxDecimalPlaces}}$`);
  return regex.test(value);
};

// Transform functions for form data
export const transformToNumber = (value: string | number): number => {
  if (typeof value === 'number') return value;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? 0 : parsed;
};

export const transformToInteger = (value: string | number): number => {
  if (typeof value === 'number') return Math.floor(value);
  const parsed = parseInt(value);
  return isNaN(parsed) ? 0 : parsed;
};

// Default values for form initialization
export const defaultHvacValues = {
  projectName: '',
  space_name: '',
  area_width: 0,
  area_length: 0,
  size_sqrft: 0,
  size_cuft: 0,
  height: 0,
  date: new Date().toISOString().split('T')[0], // Today's date in YYYY-MM-DD format
  rev: '',
  nGlass: 0,
  neGlass: 0,
  eGlass: 0,
  seGlass: 0,
  sGlass: 0,
  swGlass: 0,
  wGlass: 0,
  nwGlass: 0,
  skyLight: 0,
  // Glass length and width fields for auto-calculation
  nGlassLength: 0,
  nGlassWidth: 0,
  neGlassLength: 0,
  neGlassWidth: 0,
  eGlassLength: 0,
  eGlassWidth: 0,
  seGlassLength: 0,
  seGlassWidth: 0,
  sGlassLength: 0,
  sGlassWidth: 0,
  swGlassLength: 0,
  swGlassWidth: 0,
  wGlassLength: 0,
  wGlassWidth: 0,
  nwGlassLength: 0,
  nwGlassWidth: 0,
  skyLightLength: 0,
  skyLightWidth: 0,
  nTransGainWallGlass: 0,
  neTransGainWallGlass: 0,
  eTransGainWallGlass: 0,
  seTransGainWallGlass: 0,
  sTransGainWallGlass: 0,
  swTransGainWallGlass: 0,
  wTransGainWallGlass: 0,
  nwTransGainWallGlass: 0,
  // Solar gain wall glass length and width fields
  nTransGainWallGlassLength: 0,
  nTransGainWallGlassWidth: 0,
  neTransGainWallGlassLength: 0,
  neTransGainWallGlassWidth: 0,
  eTransGainWallGlassLength: 0,
  eTransGainWallGlassWidth: 0,
  seTransGainWallGlassLength: 0,
  seTransGainWallGlassWidth: 0,
  sTransGainWallGlassLength: 0,
  sTransGainWallGlassWidth: 0,
  swTransGainWallGlassLength: 0,
  swTransGainWallGlassWidth: 0,
  wTransGainWallGlassLength: 0,
  wTransGainWallGlassWidth: 0,
  nwTransGainWallGlassLength: 0,
  nwTransGainWallGlassWidth: 0,
  roofSun: 0,
  roofShaded: 0,
  // Roof length and width fields
  roofSunLength: 0,
  roofSunWidth: 0,
  roofShadedLength: 0,
  roofShadedWidth: 0,
  partition: 0,
  // Partition length and width fields for each direction
  partitionNorthLength: 0,
  partitionNorthWidth: 0,
  partitionSouthLength: 0,
  partitionSouthWidth: 0,
  partitionEastLength: 0,
  partitionEastWidth: 0,
  partitionWestLength: 0,
  partitionWestWidth: 0,
  transNGlass: 0,
  transNeGlass: 0,
  transEGlass: 0,
  // Summer conditions
  outside: 0,
  room: 0,
  outsideWb: 75,
  roomWb: 0,
  outsideRh: 0,
  roomRh: 55,
  outsideDp: 0,
  roomDp: 0,
  outsideGr: 74,
  roomGr: 66,
  // Summer differences (calculated, read-only)
  summerDbDiff: 0,
  summerWbDiff: 0,
  summerRhDiff: 0,
  summerDpDiff: 0,
  summerGrDiff: 0,
  // Winter conditions
  outsideWinterDb: 45,
  outsideWinterWb: 41,
  outsideWinterRh: 0,
  outsideWinterDp: 0,
  outsideWinterGr: 32,
  roomWinterDb: 74, // Summer DB reference
  roomWinterWb: 0,
  roomWinterRh: 30,
  roomWinterDp: 0,
  roomWinterGr: 0,
  // Winter differences (calculated, read-only)
  winterDbDiff: 0,
  winterWbDiff: 0,
  winterRhDiff: 0,
  winterDpDiff: 0,
  winterGrDiff: 0,
  // Monsoon conditions
  outsideMonsoonDb: 95,
  outsideMonsoonWb: 83,
  outsideMonsoonRh: 0,
  outsideMonsoonDp: 0,
  outsideMonsoonGr: 158,
  roomMonsoonDb: 74, // Summer DB reference
  roomMonsoonWb: 55, // Summer DP reference
  roomMonsoonRh: 55,
  roomMonsoonDp: 0,
  roomMonsoonGr: 66, // Summer GR reference
  // Monsoon differences (calculated, read-only)
  monsoonDbDiff: 0,
  monsoonWbDiff: 0,
  monsoonRhDiff: 0,
  monsoonDpDiff: 0,
  monsoonGrDiff: 0,
  // Internal heat sources
  occupancy: 0,
  lighting: 0,
  eqLoad: 0,
  utility: '',
  sensibleHeat: 0,
  latentHeat: 0,
  // Fresh air and ventilation
  freshAir: 0,
  AirChange: 0,
  // ADP
  selected: 54,
  indicated: 55,
  // Per-row glass factors (default 0.56 — overridden by company setting on page load)
  nGlassFactor: 0.56,
  neGlassFactor: 0.56,
  eGlassFactor: 0.56,
  seGlassFactor: 0.56,
  sGlassFactor: 0.56,
  swGlassFactor: 0.56,
  wGlassFactor: 0.56,
  nwGlassFactor: 0.56,
  skyLightFactor: 0.56,
  // Per-row wall factors (default 0.36)
  nWallFactor: 0.36,
  neWallFactor: 0.36,
  eWallFactor: 0.36,
  seWallFactor: 0.36,
  sWallFactor: 0.36,
  swWallFactor: 0.36,
  wWallFactor: 0.36,
  nwWallFactor: 0.36,
  // Per-row roof factors (default 0.55)
  roofSunFactor: 0.55,
  roofShadedFactor: 0.36,
  // Partition section factors
  allGlassFactor: 1.13,
  partitionFactor: 0.32,
  ceilingFactor: 0.32,
  floorFactor: 0.38,

  // Floor & Unit Selection
  floorName: '',
  proposedUnit: '',
  glassType: '',
  selectedTR: 0,
  selectedCFM: 0,
  selectedHP: 0,
  totalTR: 0,
  totalCFM: 0,
  totalHP: 0,
  iduHP: 0,
  oduHP: 0,
};

export type HvacFormData = z.infer<typeof hvacInputBaseSchema>;

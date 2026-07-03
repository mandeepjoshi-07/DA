// India-specific utility values for HVAC calculations
// Based on Indian building standards and climate conditions

export interface UtilityHeatValues {
  sensibleHeat: number; // BTU per person
  latentHeat: number; // BTU per person
  description: string;
}

export const INDIA_UTILITY_VALUES: Record<string, UtilityHeatValues> = {
  'residential': {
    sensibleHeat: 245,
    latentHeat: 205,
    description: 'Residential buildings - apartments, houses, villas'
  },
  'office': {
    sensibleHeat: 250,
    latentHeat: 200,
    description: 'Office buildings - corporate offices, business centers'
  },
  'commercial': {
    sensibleHeat: 255,
    latentHeat: 195,
    description: 'Commercial spaces - retail, shopping malls, restaurants'
  },
  'educational': {
    sensibleHeat: 240,
    latentHeat: 210,
    description: 'Educational institutions - schools, colleges, universities'
  },
  'healthcare': {
    sensibleHeat: 260,
    latentHeat: 190,
    description: 'Healthcare facilities - hospitals, clinics, medical centers'
  },
  'industrial': {
    sensibleHeat: 270,
    latentHeat: 180,
    description: 'Industrial facilities - manufacturing, warehouses'
  },
  'hospitality': {
    sensibleHeat: 245,
    latentHeat: 205,
    description: 'Hospitality - hotels, resorts, guest houses'
  },
  'religious': {
    sensibleHeat: 235,
    latentHeat: 215,
    description: 'Religious buildings - temples, churches, mosques'
  },
  'sports': {
    sensibleHeat: 280,
    latentHeat: 170,
    description: 'Sports facilities - gyms, sports complexes, stadiums'
  },
  'data_center': {
    sensibleHeat: 300,
    latentHeat: 150,
    description: 'Data centers - server rooms, IT facilities'
  },
  'other': {
    sensibleHeat: 0, // Will be user-defined
    latentHeat: 0, // Will be user-defined
    description: 'Other - custom sensible and latent heat values'
  }
};

export const UTILITY_OPTIONS = Object.keys(INDIA_UTILITY_VALUES).map(key => ({
  value: key,
  label: INDIA_UTILITY_VALUES[key].description.split(' - ')[0],
  description: INDIA_UTILITY_VALUES[key].description
}));

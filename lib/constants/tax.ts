// Tax configuration constants
export const TAX_TYPES = [
  { value: 'GST', label: 'GST (Goods and Services Tax)' },
  { value: 'VAT', label: 'VAT (Value Added Tax)' },
  { value: 'Sales Tax', label: 'Sales Tax' },
  { value: 'Service Tax', label: 'Service Tax' },
  { value: 'Excise Tax', label: 'Excise Tax' },
  { value: 'Customs Duty', label: 'Customs Duty' },
  { value: 'Other', label: 'Other' },
]

// Countries that require state/province for tax purposes
export const COUNTRIES_WITH_STATES = ['US', 'IN', 'CA', 'AU', 'BR', 'MX']

// Major countries list for tax configuration
export const TAX_COUNTRIES = [
  { value: 'US', label: 'United States', code: 'US' },
  { value: 'IN', label: 'India', code: 'IN' },
  { value: 'GB', label: 'United Kingdom', code: 'GB' },
  { value: 'CA', label: 'Canada', code: 'CA' },
  { value: 'AU', label: 'Australia', code: 'AU' },
  { value: 'DE', label: 'Germany', code: 'DE' },
  { value: 'FR', label: 'France', code: 'FR' },
  { value: 'IT', label: 'Italy', code: 'IT' },
  { value: 'ES', label: 'Spain', code: 'ES' },
  { value: 'NL', label: 'Netherlands', code: 'NL' },
  { value: 'BE', label: 'Belgium', code: 'BE' },
  { value: 'CH', label: 'Switzerland', code: 'CH' },
  { value: 'AT', label: 'Austria', code: 'AT' },
  { value: 'SE', label: 'Sweden', code: 'SE' },
  { value: 'NO', label: 'Norway', code: 'NO' },
  { value: 'DK', label: 'Denmark', code: 'DK' },
  { value: 'FI', label: 'Finland', code: 'FI' },
  { value: 'PL', label: 'Poland', code: 'PL' },
  { value: 'CZ', label: 'Czech Republic', code: 'CZ' },
  { value: 'HU', label: 'Hungary', code: 'HU' },
  { value: 'RO', label: 'Romania', code: 'RO' },
  { value: 'BG', label: 'Bulgaria', code: 'BG' },
  { value: 'HR', label: 'Croatia', code: 'HR' },
  { value: 'SI', label: 'Slovenia', code: 'SI' },
  { value: 'SK', label: 'Slovakia', code: 'SK' },
  { value: 'LT', label: 'Lithuania', code: 'LT' },
  { value: 'LV', label: 'Latvia', code: 'LV' },
  { value: 'EE', label: 'Estonia', code: 'EE' },
  { value: 'IE', label: 'Ireland', code: 'IE' },
  { value: 'PT', label: 'Portugal', code: 'PT' },
  { value: 'GR', label: 'Greece', code: 'GR' },
  { value: 'CY', label: 'Cyprus', code: 'CY' },
  { value: 'MT', label: 'Malta', code: 'MT' },
  { value: 'LU', label: 'Luxembourg', code: 'LU' },
  { value: 'JP', label: 'Japan', code: 'JP' },
  { value: 'KR', label: 'South Korea', code: 'KR' },
  { value: 'CN', label: 'China', code: 'CN' },
  { value: 'SG', label: 'Singapore', code: 'SG' },
  { value: 'HK', label: 'Hong Kong', code: 'HK' },
  { value: 'TH', label: 'Thailand', code: 'TH' },
  { value: 'MY', label: 'Malaysia', code: 'MY' },
  { value: 'PH', label: 'Philippines', code: 'PH' },
  { value: 'ID', label: 'Indonesia', code: 'ID' },
  { value: 'VN', label: 'Vietnam', code: 'VN' },
  { value: 'BR', label: 'Brazil', code: 'BR' },
  { value: 'MX', label: 'Mexico', code: 'MX' },
  { value: 'AR', label: 'Argentina', code: 'AR' },
  { value: 'CL', label: 'Chile', code: 'CL' },
  { value: 'CO', label: 'Colombia', code: 'CO' },
  { value: 'PE', label: 'Peru', code: 'PE' },
  { value: 'ZA', label: 'South Africa', code: 'ZA' },
  { value: 'AE', label: 'United Arab Emirates', code: 'AE' },
  { value: 'SA', label: 'Saudi Arabia', code: 'SA' },
  { value: 'IL', label: 'Israel', code: 'IL' },
  { value: 'TR', label: 'Turkey', code: 'TR' },
  { value: 'RU', label: 'Russia', code: 'RU' },
  { value: 'UA', label: 'Ukraine', code: 'UA' },
  { value: 'NZ', label: 'New Zealand', code: 'NZ' },
]

// US States
export const US_STATES = [
  { value: 'AL', label: 'Alabama' },
  { value: 'AK', label: 'Alaska' },
  { value: 'AZ', label: 'Arizona' },
  { value: 'AR', label: 'Arkansas' },
  { value: 'CA', label: 'California' },
  { value: 'CO', label: 'Colorado' },
  { value: 'CT', label: 'Connecticut' },
  { value: 'DE', label: 'Delaware' },
  { value: 'FL', label: 'Florida' },
  { value: 'GA', label: 'Georgia' },
  { value: 'HI', label: 'Hawaii' },
  { value: 'ID', label: 'Idaho' },
  { value: 'IL', label: 'Illinois' },
  { value: 'IN', label: 'Indiana' },
  { value: 'IA', label: 'Iowa' },
  { value: 'KS', label: 'Kansas' },
  { value: 'KY', label: 'Kentucky' },
  { value: 'LA', label: 'Louisiana' },
  { value: 'ME', label: 'Maine' },
  { value: 'MD', label: 'Maryland' },
  { value: 'MA', label: 'Massachusetts' },
  { value: 'MI', label: 'Michigan' },
  { value: 'MN', label: 'Minnesota' },
  { value: 'MS', label: 'Mississippi' },
  { value: 'MO', label: 'Missouri' },
  { value: 'MT', label: 'Montana' },
  { value: 'NE', label: 'Nebraska' },
  { value: 'NV', label: 'Nevada' },
  { value: 'NH', label: 'New Hampshire' },
  { value: 'NJ', label: 'New Jersey' },
  { value: 'NM', label: 'New Mexico' },
  { value: 'NY', label: 'New York' },
  { value: 'NC', label: 'North Carolina' },
  { value: 'ND', label: 'North Dakota' },
  { value: 'OH', label: 'Ohio' },
  { value: 'OK', label: 'Oklahoma' },
  { value: 'OR', label: 'Oregon' },
  { value: 'PA', label: 'Pennsylvania' },
  { value: 'RI', label: 'Rhode Island' },
  { value: 'SC', label: 'South Carolina' },
  { value: 'SD', label: 'South Dakota' },
  { value: 'TN', label: 'Tennessee' },
  { value: 'TX', label: 'Texas' },
  { value: 'UT', label: 'Utah' },
  { value: 'VT', label: 'Vermont' },
  { value: 'VA', label: 'Virginia' },
  { value: 'WA', label: 'Washington' },
  { value: 'WV', label: 'West Virginia' },
  { value: 'WI', label: 'Wisconsin' },
  { value: 'WY', label: 'Wyoming' },
]

// Indian States
export const INDIAN_STATES = [
  { value: 'AP', label: 'Andhra Pradesh' },
  { value: 'AR', label: 'Arunachal Pradesh' },
  { value: 'AS', label: 'Assam' },
  { value: 'BR', label: 'Bihar' },
  { value: 'CT', label: 'Chhattisgarh' },
  { value: 'GA', label: 'Goa' },
  { value: 'GJ', label: 'Gujarat' },
  { value: 'HR', label: 'Haryana' },
  { value: 'HP', label: 'Himachal Pradesh' },
  { value: 'JK', label: 'Jammu and Kashmir' },
  { value: 'JH', label: 'Jharkhand' },
  { value: 'KA', label: 'Karnataka' },
  { value: 'KL', label: 'Kerala' },
  { value: 'MP', label: 'Madhya Pradesh' },
  { value: 'MH', label: 'Maharashtra' },
  { value: 'MN', label: 'Manipur' },
  { value: 'ML', label: 'Meghalaya' },
  { value: 'MZ', label: 'Mizoram' },
  { value: 'NL', label: 'Nagaland' },
  { value: 'OR', label: 'Odisha' },
  { value: 'PB', label: 'Punjab' },
  { value: 'RJ', label: 'Rajasthan' },
  { value: 'SK', label: 'Sikkim' },
  { value: 'TN', label: 'Tamil Nadu' },
  { value: 'TG', label: 'Telangana' },
  { value: 'TR', label: 'Tripura' },
  { value: 'UP', label: 'Uttar Pradesh' },
  { value: 'UT', label: 'Uttarakhand' },
  { value: 'WB', label: 'West Bengal' },
  { value: 'AN', label: 'Andaman and Nicobar Islands' },
  { value: 'CH', label: 'Chandigarh' },
  { value: 'DN', label: 'Dadra and Nagar Haveli' },
  { value: 'DD', label: 'Daman and Diu' },
  { value: 'DL', label: 'Delhi' },
  { value: 'LD', label: 'Lakshadweep' },
  { value: 'PY', label: 'Puducherry' },
]

// Canadian Provinces
export const CANADIAN_PROVINCES = [
  { value: 'AB', label: 'Alberta' },
  { value: 'BC', label: 'British Columbia' },
  { value: 'MB', label: 'Manitoba' },
  { value: 'NB', label: 'New Brunswick' },
  { value: 'NL', label: 'Newfoundland and Labrador' },
  { value: 'NS', label: 'Nova Scotia' },
  { value: 'ON', label: 'Ontario' },
  { value: 'PE', label: 'Prince Edward Island' },
  { value: 'QC', label: 'Quebec' },
  { value: 'SK', label: 'Saskatchewan' },
  { value: 'NT', label: 'Northwest Territories' },
  { value: 'NU', label: 'Nunavut' },
  { value: 'YT', label: 'Yukon' },
]

// Get states/provinces for a specific country
export function getStatesForCountry(countryCode: string) {
  switch (countryCode) {
    case 'US':
      return US_STATES
    case 'IN':
      return INDIAN_STATES
    case 'CA':
      return CANADIAN_PROVINCES
    default:
      return []
  }
}

// Check if a country requires state/province
export function countryRequiresState(countryCode: string): boolean {
  return COUNTRIES_WITH_STATES.includes(countryCode)
}

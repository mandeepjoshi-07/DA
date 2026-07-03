// Country detection and settings based on phone country codes
export interface CountrySettings {
  countryCode: string
  countryName: string
  currency: string
  language: string
  timezone: string
  dateFormat: string
  phoneCode: string
  unitSystem?: string // 'SI' or 'Imperial'
}

export const COUNTRY_SETTINGS: Record<string, CountrySettings> = {
  '+1': {
    countryCode: 'US',
    countryName: 'United States',
    currency: 'USD',
    language: 'en',
    timezone: 'America/New_York',
    dateFormat: 'MM/DD/YYYY',
    phoneCode: '+1',
    unitSystem: 'Imperial'
  },
  '+91': {
    countryCode: 'IN',
    countryName: 'India',
    currency: 'INR',
    language: 'en',
    timezone: 'Asia/Kolkata',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+91',
    unitSystem: 'Imperial' // India uses sqft
  },
  '+44': {
    countryCode: 'GB',
    countryName: 'United Kingdom',
    currency: 'GBP',
    language: 'en',
    timezone: 'Europe/London',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+44'
  },
  '+49': {
    countryCode: 'DE',
    countryName: 'Germany',
    currency: 'EUR',
    language: 'de',
    timezone: 'Europe/Berlin',
    dateFormat: 'DD.MM.YYYY',
    phoneCode: '+49'
  },
  '+33': {
    countryCode: 'FR',
    countryName: 'France',
    currency: 'EUR',
    language: 'fr',
    timezone: 'Europe/Paris',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+33'
  },
  '+86': {
    countryCode: 'CN',
    countryName: 'China',
    currency: 'CNY',
    language: 'zh',
    timezone: 'Asia/Shanghai',
    dateFormat: 'YYYY-MM-DD',
    phoneCode: '+86'
  },
  '+81': {
    countryCode: 'JP',
    countryName: 'Japan',
    currency: 'JPY',
    language: 'ja',
    timezone: 'Asia/Tokyo',
    dateFormat: 'YYYY/MM/DD',
    phoneCode: '+81'
  },
  '+61': {
    countryCode: 'AU',
    countryName: 'Australia',
    currency: 'AUD',
    language: 'en',
    timezone: 'Australia/Sydney',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+61'
  },
  '+55': {
    countryCode: 'BR',
    countryName: 'Brazil',
    currency: 'BRL',
    language: 'pt',
    timezone: 'America/Sao_Paulo',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+55'
  },
  '+7': {
    countryCode: 'RU',
    countryName: 'Russia',
    currency: 'RUB',
    language: 'ru',
    timezone: 'Europe/Moscow',
    dateFormat: 'DD.MM.YYYY',
    phoneCode: '+7'
  },
  '+971': {
    countryCode: 'AE',
    countryName: 'United Arab Emirates',
    currency: 'AED',
    language: 'ar',
    timezone: 'Asia/Dubai',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+971',
    unitSystem: 'SI' // Gulf countries use meters
  },
  '+966': {
    countryCode: 'SA',
    countryName: 'Saudi Arabia',
    currency: 'SAR',
    language: 'ar',
    timezone: 'Asia/Riyadh',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+966',
    unitSystem: 'SI' // Gulf countries use meters
  },
  '+27': {
    countryCode: 'ZA',
    countryName: 'South Africa',
    currency: 'ZAR',
    language: 'en',
    timezone: 'Africa/Johannesburg',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+27'
  },
  '+52': {
    countryCode: 'MX',
    countryName: 'Mexico',
    currency: 'MXN',
    language: 'es',
    timezone: 'America/Mexico_City',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+52'
  },
  '+39': {
    countryCode: 'IT',
    countryName: 'Italy',
    currency: 'EUR',
    language: 'it',
    timezone: 'Europe/Rome',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+39'
  },
  '+34': {
    countryCode: 'ES',
    countryName: 'Spain',
    currency: 'EUR',
    language: 'es',
    timezone: 'Europe/Madrid',
    dateFormat: 'DD/MM/YYYY',
    phoneCode: '+34'
  },
  '+31': {
    countryCode: 'NL',
    countryName: 'Netherlands',
    currency: 'EUR',
    language: 'nl',
    timezone: 'Europe/Amsterdam',
    dateFormat: 'DD-MM-YYYY',
    phoneCode: '+31'
  },
  '+46': {
    countryCode: 'SE',
    countryName: 'Sweden',
    currency: 'SEK',
    language: 'sv',
    timezone: 'Europe/Stockholm',
    dateFormat: 'YYYY-MM-DD',
    phoneCode: '+46'
  },
  '+47': {
    countryCode: 'NO',
    countryName: 'Norway',
    currency: 'NOK',
    language: 'no',
    timezone: 'Europe/Oslo',
    dateFormat: 'DD.MM.YYYY',
    phoneCode: '+47'
  },
  '+45': {
    countryCode: 'DK',
    countryName: 'Denmark',
    currency: 'DKK',
    language: 'da',
    timezone: 'Europe/Copenhagen',
    dateFormat: 'DD.MM.YYYY',
    phoneCode: '+45'
  },
  '+358': {
    countryCode: 'FI',
    countryName: 'Finland',
    currency: 'EUR',
    language: 'fi',
    timezone: 'Europe/Helsinki',
    dateFormat: 'DD.MM.YYYY',
    phoneCode: '+358'
  }
}

/**
 * Detect country settings from phone number
 * @param phoneNumber - Phone number with country code (e.g., "+919876543210")
 * @returns CountrySettings object or default US settings
 */
export function detectCountryFromPhone(phoneNumber: string): CountrySettings {
  if (!phoneNumber || !phoneNumber.startsWith('+')) {
    return COUNTRY_SETTINGS['+1'] // Default to US
  }

  // Try to match the longest country codes first
  const sortedCodes = Object.keys(COUNTRY_SETTINGS).sort((a, b) => b.length - a.length)
  
  for (const code of sortedCodes) {
    if (phoneNumber.startsWith(code)) {
      return COUNTRY_SETTINGS[code]
    }
  }

  // If no match found, return default US settings
  return COUNTRY_SETTINGS['+1']
}

/**
 * Get all available countries for selection
 * @returns Array of country settings
 */
export function getAllCountries(): CountrySettings[] {
  return Object.values(COUNTRY_SETTINGS)
}

/**
 * Get country settings by country code
 * @param countryCode - ISO country code (e.g., 'US', 'IN')
 * @returns CountrySettings object or null
 */
export function getCountryByCode(countryCode: string): CountrySettings | null {
  const country = Object.values(COUNTRY_SETTINGS).find(
    settings => settings.countryCode === countryCode
  )
  return country || null
}

/**
 * Format phone number with country code
 * @param phoneNumber - Raw phone number
 * @param countryCode - Country code (e.g., '+91')
 * @returns Formatted phone number
 */
export function formatPhoneNumber(phoneNumber: string, countryCode: string): string {
  if (phoneNumber.startsWith('+')) {
    return phoneNumber
  }
  
  // Remove any non-digit characters
  const cleanNumber = phoneNumber.replace(/\D/g, '')
  
  // Add country code if not present
  return `${countryCode}${cleanNumber}`
}

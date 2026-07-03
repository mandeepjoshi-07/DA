/**
 * Utility functions for location-based features
 */

/**
 * Detects if the user is in the US based on their timezone
 * @returns Promise<boolean> - true if user is in US, false otherwise
 */

/**
 * Location utility functions for distance calculation and verification
 */

export interface Coordinates {
  latitude: number
  longitude: number
}

export interface LocationVerificationResult {
  isWithinRadius: boolean
  distance: number
  radius: number
  message: string
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param coord1 First coordinate (worker location)
 * @param coord2 Second coordinate (project location)
 * @returns Distance in meters
 */
export function calculateDistance(coord1: Coordinates, coord2: Coordinates): number {
  const R = 6371000 // Earth's radius in meters
  const dLat = toRadians(coord2.latitude - coord1.latitude)
  const dLon = toRadians(coord2.longitude - coord1.longitude)
  
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(coord1.latitude)) * Math.cos(toRadians(coord2.latitude)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  const distance = R * c
  
  return Math.round(distance)
}

/**
 * Convert degrees to radians
 */
function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180)
}

/**
 * Verify if worker location is within project radius
 * @param workerLocation Worker's current coordinates
 * @param projectLocation Project's coordinates
 * @param radius Allowed radius in meters (default: 100m)
 * @returns Verification result with distance and status
 */
export function verifyLocation(
  workerLocation: Coordinates,
  projectLocation: Coordinates,
  radius: number = 100
): LocationVerificationResult {
  const distance = calculateDistance(workerLocation, projectLocation)
  const isWithinRadius = distance <= radius
  
  return {
    isWithinRadius,
    distance,
    radius,
    message: isWithinRadius 
      ? `Location verified. You are ${distance}m from project location.`
      : `Location verification failed. You are ${distance}m from project location, but must be within ${radius}m.`
  }
}

/**
 * Format distance for display
 * @param distance Distance in meters
 * @returns Formatted distance string
 */
export function formatDistance(distance: number): string {
  if (distance < 1000) {
    return `${distance}m`
  } else {
    const km = (distance / 1000).toFixed(1)
    return `${km}km`
  }
}

/**
 * Check if coordinates are valid
 * @param latitude Latitude value
 * @param longitude Longitude value
 * @returns True if coordinates are valid
 */
export function isValidCoordinates(latitude: number, longitude: number): boolean {
  return (
    latitude >= -90 && latitude <= 90 &&
    longitude >= -180 && longitude <= 180 &&
    !isNaN(latitude) && !isNaN(longitude)
  )
}






export async function isUserInUS(): Promise<boolean> {
  try {
    // Get the user's timezone
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    // US timezones
    const usTimezones = [
      'America/New_York',
      'America/Chicago', 
      'America/Denver',
      'America/Los_Angeles',
      'America/Anchorage',
      'America/Adak',
      'Pacific/Honolulu',
      'America/Phoenix',
      'America/Detroit',
      'America/Indiana/Indianapolis',
      'America/Indiana/Knox',
      'America/Indiana/Marengo',
      'America/Indiana/Petersburg',
      'America/Indiana/Tell_City',
      'America/Indiana/Vevay',
      'America/Indiana/Vincennes',
      'America/Indiana/Winamac',
      'America/Kentucky/Louisville',
      'America/Kentucky/Monticello',
      'America/Menominee',
      'America/Metlakatla',
      'America/Nome',
      'America/Sitka',
      'America/Yakutat'
    ];
    
    return usTimezones.includes(timezone);
  } catch (error) {
    console.warn('Could not detect timezone, defaulting to SI units:', error);
    return false; // Default to SI if detection fails
  }
}

/**
 * Gets the default unit system based on user location
 * @returns Promise<'SI' | 'IMPERIAL'> - Default unit system
 */
export async function getDefaultUnitSystem(): Promise<'SI' | 'IMPERIAL'> {
  const isUS = await isUserInUS();
  return isUS ? 'IMPERIAL' : 'SI';
}

/**
 * Alternative method using UTC offset (less reliable but works without timezone API)
 * @returns boolean - true if user appears to be in US based on UTC offset
 */
export function isUserInUSByOffset(): boolean {
  try {
    const now = new Date();
    const utcOffset = now.getTimezoneOffset(); // Minutes behind UTC
    
    // US timezones range from UTC-12 (Hawaii) to UTC+12 (some Pacific islands)
    // Most US mainland is UTC-5 to UTC-8
    // This is a rough approximation
    const offsetHours = utcOffset / -60; // Convert to hours ahead of UTC
    
    // US timezones are typically UTC-5 to UTC-10
    return offsetHours >= -10 && offsetHours <= -5;
  } catch (error) {
    console.warn('Could not detect UTC offset, defaulting to SI units:', error);
    return false;
  }
}
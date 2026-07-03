/**
 * Utility functions for location-based calculations and validations
 */

export interface LocationCoordinates {
  latitude: number;
  longitude: number;
}

export interface DistanceResult {
  text: string;
  value: number; // in meters
}

export interface TravelTimeResult {
  text: string;
  value: number; // in seconds
}

export interface LocationValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validates if coordinates are within valid ranges
 */
export function validateCoordinates(
  lat: number,
  lng: number,
): LocationValidationResult {
  if (isNaN(lat) || isNaN(lng)) {
    return {
      isValid: false,
      error: "Invalid coordinates: latitude and longitude must be numbers",
    };
  }

  if (lat < -90 || lat > 90) {
    return {
      isValid: false,
      error: "Invalid latitude: must be between -90 and 90 degrees",
    };
  }

  if (lng < -180 || lng > 180) {
    return {
      isValid: false,
      error: "Invalid longitude: must be between -180 and 180 degrees",
    };
  }

  return { isValid: true };
}

/**
 * Calculates the straight-line distance between two points using Haversine formula
 * This is a fallback when Google Maps API is not available
 */
export function calculateHaversineDistance(
  point1: LocationCoordinates,
  point2: LocationCoordinates,
): { distance: number; distanceText: string } {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (point1.latitude * Math.PI) / 180;
  const φ2 = (point2.latitude * Math.PI) / 180;
  const Δφ = ((point2.latitude - point1.latitude) * Math.PI) / 180;
  const Δλ = ((point2.longitude - point1.longitude) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const distance = R * c; // in meters

  return {
    distance,
    distanceText: formatDistance(distance),
  };
}

/**
 * Formats distance in a human-readable format
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)}m`;
  } else {
    const km = meters / 1000;
    return `${km.toFixed(1)}km`;
  }
}

/**
 * Formats duration in a human-readable format
 */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  } else {
    return `${remainingSeconds}s`;
  }
}

/**
 * Validates query parameters for location-based requests
 */
export function validateLocationQueryParams(searchParams: URLSearchParams): {
  isValid: boolean;
  workerLat?: number;
  workerLng?: number;
  error?: string;
} {
  const lat = searchParams.get("lat");
  const lng = searchParams.get("lng");

  if (!lat || !lng) {
    return {
      isValid: false,
      error: "Associate location parameters (lat, lng) are required",
    };
  }

  const workerLat = parseFloat(lat);
  const workerLng = parseFloat(lng);

  const validation = validateCoordinates(workerLat, workerLng);
  if (!validation.isValid) {
    return {
      isValid: false,
      error: validation.error,
    };
  }

  return {
    isValid: true,
    workerLat,
    workerLng,
  };
}

/**
 * Google Maps Distance Matrix API response types
 */
export interface GoogleMapsDistanceMatrixResponse {
  destination_addresses: string[];
  origin_addresses: string[];
  rows: Array<{
    elements: Array<{
      distance: {
        text: string;
        value: number;
      };
      duration: {
        text: string;
        value: number;
      };
      status: string;
    }>;
  }>;
  status: string;
}

/**
 * Calls Google Maps Distance Matrix API
 */
export async function getDistanceFromGoogleMaps(
  origin: LocationCoordinates,
  destination: LocationCoordinates,
  apiKey: string,
): Promise<{
  success: boolean;
  distance?: DistanceResult;
  travelTime?: TravelTimeResult;
  error?: string;
}> {
  try {
    const origins = `${origin.latitude},${origin.longitude}`;
    const destinations = `${destination.latitude},${destination.longitude}`;

    const response = await fetch(
      `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origins}&destinations=${destinations}&units=metric&key=${apiKey}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      },
    );

    if (!response.ok) {
      throw new Error(
        `Google Maps API error: ${response.status} ${response.statusText}`,
      );
    }

    const data: GoogleMapsDistanceMatrixResponse = await response.json();

    if (data.status !== "OK") {
      return {
        success: false,
        error: `Google Maps API error: ${data.status}`,
      };
    }

    const element = data.rows[0]?.elements[0];
    if (!element || element.status !== "OK") {
      return {
        success: false,
        error: `Distance calculation failed: ${element?.status || "No data returned"}`,
      };
    }

    return {
      success: true,
      distance: {
        text: element.distance.text,
        value: element.distance.value,
      },
      travelTime: {
        text: element.duration.text,
        value: element.duration.value,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: `Distance calculation error: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

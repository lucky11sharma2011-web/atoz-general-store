export interface DetectedLocation {
  lat: number;
  lng: number;
  address: string;
  mapsUrl: string;
}

/**
 * Calculates distance in kilometers between two coordinates using the Haversine formula.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Detects user's current GPS coordinates and reverse-geocodes into a street address.
 * Uses Google Maps Geocoding API if VITE_GOOGLE_MAPS_API_KEY is set,
 * otherwise falls back to free OpenStreetMap Nominatim.
 */
export async function detectCurrentLocation(): Promise<DetectedLocation> {
  if (!navigator.geolocation) {
    throw new Error('Geolocation is not supported by your browser.');
  }

  const coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      (err) => reject(new Error(err.message || 'Location permission denied.')),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  const lat = Number(coords.latitude.toFixed(6));
  const lng = Number(coords.longitude.toFixed(6));
  const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;

  const gmapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  let address = `${lat}, ${lng}`;

  try {
    if (gmapsKey && !gmapsKey.includes('optional')) {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${gmapsKey}`
      );
      const data = (await res.json()) as {
        results?: Array<{ formatted_address?: string }>;
      };
      if (data.results?.[0]?.formatted_address) {
        address = data.results[0].formatted_address;
        return { lat, lng, address, mapsUrl };
      }
    }

    // Free OpenStreetMap Nominatim fallback
    const osmRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } }
    );
    const osmData = (await osmRes.json()) as { display_name?: string };
    if (osmData.display_name) {
      address = osmData.display_name;
    }
  } catch {
    // Keep lat/lng fallback string if reverse geocoding fails
  }

  return { lat, lng, address, mapsUrl };
}

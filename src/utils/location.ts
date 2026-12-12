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
  const R = 6371;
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

export async function reverseGeocodeCoords(
  lat: number,
  lng: number
): Promise<string> {
  const gmapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  let address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

  try {
    if (gmapsKey && !gmapsKey.includes('optional')) {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${gmapsKey}`
      );
      const data = (await res.json()) as {
        results?: Array<{ formatted_address?: string }>;
      };
      if (data.results?.[0]?.formatted_address) {
        return data.results[0].formatted_address;
      }
    }

    const osmRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } }
    );
    const osmData = (await osmRes.json()) as { display_name?: string };
    if (osmData.display_name) {
      address = osmData.display_name;
    }
  } catch {
    // Keep coordinate fallback string
  }

  return address;
}

function getPositionPromise(
  options: PositionOptions
): Promise<GeolocationCoordinates> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      (err) => reject(new Error(err.message || 'Location permission denied.')),
      options
    );
  });
}

/**
 * Fast two-stage mobile-friendly geolocation:
 * 1. Instant cell/Wi-Fi fix ({ enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 })
 * 2. Fallback/refinement with high accuracy ({ enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 })
 */
export async function detectCurrentLocation(): Promise<DetectedLocation> {
  if (!navigator.geolocation) {
    throw new Error('Geolocation is not supported by your browser.');
  }

  let coords: GeolocationCoordinates;
  try {
    coords = await getPositionPromise({
      enableHighAccuracy: false,
      timeout: 6000,
      maximumAge: 60000,
    });
  } catch {
    coords = await getPositionPromise({
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 10000,
    });
  }

  const lat = Number(coords.latitude.toFixed(6));
  const lng = Number(coords.longitude.toFixed(6));
  const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
  const address = await reverseGeocodeCoords(lat, lng);

  return { lat, lng, address, mapsUrl };
}

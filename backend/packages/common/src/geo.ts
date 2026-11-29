import axios from 'axios';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface RouteEstimate {
  distanceKm: number;
  durationMinutes: number;
  isSimulated: boolean;
  provider: 'google' | 'mapbox' | 'fallback-haversine';
  disclaimer?: string;
}

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

/**
 * Estimates travel distance and ETA between two coordinates.
 * Uses Google Maps / Mapbox when configured; otherwise falls back cleanly
 * to Haversine road-factor approximation and marks isSimulated=true.
 */
export async function estimateRoute(from: GeoPoint, to: GeoPoint): Promise<RouteEstimate> {
  const provider = (process.env.MAPS_PROVIDER || 'fallback').toLowerCase();

  if (provider === 'google' && process.env.GOOGLE_MAPS_API_KEY) {
    try {
      const url = 'https://maps.googleapis.com/maps/api/distancematrix/json';
      const { data } = await axios.get(url, {
        params: {
          origins: `${from.lat},${from.lng}`,
          destinations: `${to.lat},${to.lng}`,
          key: process.env.GOOGLE_MAPS_API_KEY,
        },
        timeout: 4000,
      });
      const el = data?.rows?.[0]?.elements?.[0];
      if (el?.status === 'OK') {
        return {
          distanceKm: Number((el.distance.value / 1000).toFixed(2)),
          durationMinutes: Math.max(1, Math.round(el.duration.value / 60)),
          isSimulated: false,
          provider: 'google',
        };
      }
    } catch {
      // Fall through to honest fallback
    }
  }

  if (provider === 'mapbox' && process.env.MAPBOX_ACCESS_TOKEN) {
    try {
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${from.lng},${from.lat};${to.lng},${to.lat}`;
      const { data } = await axios.get(url, {
        params: { access_token: process.env.MAPBOX_ACCESS_TOKEN },
        timeout: 4000,
      });
      const route = data?.routes?.[0];
      if (route) {
        return {
          distanceKm: Number((route.distance / 1000).toFixed(2)),
          durationMinutes: Math.max(1, Math.round(route.duration / 60)),
          isSimulated: false,
          provider: 'mapbox',
        };
      }
    } catch {
      // Fall through to honest fallback
    }
  }

  const straightKm = haversineDistanceKm(from, to);
  const roadDistanceKm = Number((straightKm * 1.32).toFixed(2));
  // Conservative urban India speed ~26 km/h + 2 min dispatch buffer
  const durationMinutes = Math.max(3, Math.round((roadDistanceKm / 26) * 60 + 2));

  return {
    distanceKm: roadDistanceKm,
    durationMinutes,
    isSimulated: true,
    provider: 'fallback-haversine',
    disclaimer:
      'Estimated using straight-line road factor (no Google Maps/Mapbox API key configured).',
  };
}

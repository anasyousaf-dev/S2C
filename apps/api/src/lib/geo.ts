import { Zone } from '@prisma/client';
import { prisma } from './prisma';

export interface LatLng {
  lat: number;
  lng: number;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function haversineMeters(a: LatLng, b: LatLng): number {
  return Math.round(haversineKm(a, b) * 1000);
}

function pointInPolygon(point: LatLng, polygon: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersect =
      yi > point.lng !== yj > point.lng &&
      point.lat < ((xj - xi) * (point.lng - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export async function resolveZoneForPoint(
  point: LatLng,
  preferredZoneId?: string | null,
): Promise<Zone> {
  const zones = await prisma.zone.findMany({ where: { active: true } });
  if (zones.length === 0) {
    throw new Error('No active zones configured in database. Run seed first.');
  }
  if (preferredZoneId) {
    const exact = zones.find((z) => z.id === preferredZoneId || z.slug === preferredZoneId || z.name.toLowerCase() === preferredZoneId.toLowerCase());
    if (exact) return exact;
  }

  for (const zone of zones) {
    if (Array.isArray(zone.polygonJson) && zone.polygonJson.length >= 3) {
      const poly = zone.polygonJson as Array<[number, number]>;
      if (pointInPolygon(point, poly)) {
        return zone;
      }
    }
  }

  let nearest = zones[0];
  let bestDist = Infinity;
  for (const zone of zones) {
    const d = haversineKm(point, { lat: zone.centerLat, lng: zone.centerLng });
    if (d < bestDist) {
      bestDist = d;
      nearest = zone;
    }
  }
  return nearest;
}

export function sequenceStopsNearestFirst<T extends { id: string; lat: number; lng: number }>(
  pickup: LatLng,
  stops: T[],
): { ordered: T[]; totalDistanceKm: number } {
  const remaining = [...stops];
  const ordered: T[] = [];
  let cursor: LatLng = pickup;
  let totalKm = 0;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineKm(cursor, remaining[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const [next] = remaining.splice(bestIdx, 1);
    ordered.push(next);
    // Apply urban road factor (~1.28x straight line) with a small minimum per stop
    totalKm += Math.max(0.4, bestDist * 1.28);
    cursor = next;
  }

  return {
    ordered,
    totalDistanceKm: Math.round(totalKm * 10) / 10,
  };
}

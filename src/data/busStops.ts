import type { FeatureCollection, Point } from 'geojson';

import busStopsGeoJson from '@/assets/gtfs-static/bus-stops.json';

export type BusRoute = { id: string; color: string; name: string };
export type BusPlatform = { directionId: 0 | 1; compass: 'N' | 'E' | 'S' | 'W'; headsign: string | null };
export type BusStopProperties = {
  stopId: string; // "BUS-<rawStopId>"
  system: 'bus';
  rawStopId: string;
  name: string;
  routes: BusRoute[];
  platforms: BusPlatform[];
};
export type BusStopFeature = { type: 'Feature'; geometry: Point; properties: BusStopProperties };

export const busStops = (busStopsGeoJson as FeatureCollection<Point, BusStopProperties>).features as BusStopFeature[];

export const busStopById = new Map(busStops.map((s) => [s.properties.stopId, s]));

import type { FeatureCollection, Point } from 'geojson';

import railStationsGeoJson from '@/assets/gtfs-static/rail-stations.json';
import type { RailSystem } from '@/constants/mtaRailFeeds';

export type RailRoute = { id: string; color: string; name: string };
export type RailPlatform = { directionId: 0 | 1; compass: 'N' | 'E' | 'S' | 'W'; inbound: boolean };
export type RailStationProperties = {
  stopId: string; // "<system>-<rawStopId>", e.g. "LIRR-102"
  system: RailSystem;
  rawStopId: string;
  name: string;
  routes: RailRoute[];
  platforms: RailPlatform[];
};
export type RailStationFeature = { type: 'Feature'; geometry: Point; properties: RailStationProperties };

export const railStations = (railStationsGeoJson as FeatureCollection<Point, RailStationProperties>)
  .features as RailStationFeature[];

export const railStationById = new Map(railStations.map((s) => [s.properties.stopId, s]));

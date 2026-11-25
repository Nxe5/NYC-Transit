import type { FeatureCollection, Point } from 'geojson';

import stationsGeoJson from '@/assets/gtfs-static/subway-stations.json';

export type Route = { id: string; color: string; name: string };
export type Platform = { stopId: string; suffix: 'N' | 'S'; compass: 'N' | 'E' | 'S' | 'W' };
export type StationProperties = {
  stopId: string;
  system: 'subway';
  memberStopIds: string[];
  name: string;
  routes: Route[];
  platforms: Platform[];
};
export type StationFeature = { type: 'Feature'; geometry: Point; properties: StationProperties };

export const subwayStations = (stationsGeoJson as FeatureCollection<Point, StationProperties>)
  .features as StationFeature[];

export const subwayStationById = new Map(subwayStations.map((s) => [s.properties.stopId, s]));

/** All distinct routes across every station, for search/filter UI - sorted by MTA's route_sort_order (preserved by first-seen order in the build script). */
export const allSubwayRoutes: Route[] = (() => {
  const seen = new Map<string, Route>();
  for (const s of subwayStations) {
    for (const r of s.properties.routes) {
      if (!seen.has(r.id)) seen.set(r.id, r);
    }
  }
  return Array.from(seen.values());
})();

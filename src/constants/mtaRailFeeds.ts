const BASE = 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds';

export type RailSystem = 'LIRR' | 'MNR';

export const RAIL_FEED_URL: Record<RailSystem, string> = {
  LIRR: `${BASE}/lirr%2Fgtfs-lirr`,
  MNR: `${BASE}/mnr%2Fgtfs-mnr`,
};

// Manhattan-side terminal raw stop_ids per system - must match scripts/build-rail-static.mjs.
export const MANHATTAN_TERMINALS: Record<RailSystem, string[]> = {
  LIRR: ['237', '349'], // Penn Station, Grand Central (Madison)
  MNR: ['1'], // Grand Central
};

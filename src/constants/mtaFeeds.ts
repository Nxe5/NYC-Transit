// MTA's static subway GTFS-RT feeds, split by line group - keyless as of the current
// developer portal (verified in docs/mta-feed-verification.md). Fetched directly from
// the device, no backend involved.
const BASE = 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds';

export const FEED_URL_BY_GROUP = {
  ace: `${BASE}/nyct%2Fgtfs-ace`,
  bdfm: `${BASE}/nyct%2Fgtfs-bdfm`,
  g: `${BASE}/nyct%2Fgtfs-g`,
  jz: `${BASE}/nyct%2Fgtfs-jz`,
  nqrw: `${BASE}/nyct%2Fgtfs-nqrw`,
  l: `${BASE}/nyct%2Fgtfs-l`,
  numbered: `${BASE}/nyct%2Fgtfs`,
  si: `${BASE}/nyct%2Fgtfs-si`,
} as const;

export type FeedGroup = keyof typeof FEED_URL_BY_GROUP;

// Keyed by route_id (not display name - GS/FS/H all display as "S" but are three
// different shuttles in three different feed groups).
export const FEED_GROUP_BY_ROUTE: Record<string, FeedGroup> = {
  A: 'ace', C: 'ace', E: 'ace', H: 'ace', FS: 'ace',
  B: 'bdfm', D: 'bdfm', F: 'bdfm', FX: 'bdfm', M: 'bdfm',
  G: 'g',
  J: 'jz', Z: 'jz',
  N: 'nqrw', Q: 'nqrw', R: 'nqrw', W: 'nqrw',
  L: 'l',
  '1': 'numbered', '2': 'numbered', '3': 'numbered', '4': 'numbered',
  '5': 'numbered', '6': 'numbered', '6X': 'numbered', '7': 'numbered', '7X': 'numbered', GS: 'numbered',
  SI: 'si',
};

export function feedGroupsForRouteIds(routeIds: string[]): FeedGroup[] {
  const groups = new Set<FeedGroup>();
  for (const id of routeIds) {
    const group = FEED_GROUP_BY_ROUTE[id];
    if (group) groups.add(group);
  }
  return Array.from(groups);
}

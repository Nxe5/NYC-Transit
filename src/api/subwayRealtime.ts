import GtfsRealtimeBindings from 'gtfs-realtime-bindings';
import type Long from 'long';
// Explicit WinterCG-compliant fetch (guaranteed binary/.arrayBuffer() support), rather
// than relying on the implicit global fetch's current default implementation.
import { fetch } from 'expo/fetch';

import { FEED_URL_BY_GROUP, type FeedGroup } from '@/constants/mtaFeeds';

export type Arrival = {
  routeId: string; // normalized (6X/7X/FX collapsed to 6/7/F, matching the station's stored route ids)
  stopId: string; // child stop id, e.g. "127N"
  arrivalEpochSeconds: number;
  tripId: string;
};

const CACHE_TTL_MS = 20_000;
const cache = new Map<FeedGroup, { fetchedAt: number; arrivals: Arrival[] }>();
const inFlight = new Map<FeedGroup, Promise<Arrival[]>>();

function normalizeRouteId(routeId: string): string {
  if ((routeId === '6X' || routeId === '7X' || routeId === 'FX')) return routeId.slice(0, -1);
  return routeId;
}

// protobufjs decodes 64-bit fields (like epoch timestamps) as a Long instance, not a
// plain number, unless the value fits in a JS safe integer and the runtime knows that -
// handle both shapes rather than assuming one.
function toNumber(value: number | Long | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === 'number') return value;
  return value.toNumber();
}

async function fetchFeedGroup(group: FeedGroup): Promise<Arrival[]> {
  const cached = cache.get(group);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached.arrivals;

  const existing = inFlight.get(group);
  if (existing) return existing;

  const promise = (async () => {
    const res = await fetch(FEED_URL_BY_GROUP[group]);
    if (!res.ok) throw new Error(`MTA feed ${group} returned ${res.status}`);
    const buffer = await res.arrayBuffer();
    const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(new Uint8Array(buffer));

    const arrivals: Arrival[] = [];
    for (const entity of feed.entity) {
      const tripUpdate = entity.tripUpdate;
      if (!tripUpdate?.trip?.routeId || !tripUpdate.stopTimeUpdate) continue;
      const routeId = normalizeRouteId(tripUpdate.trip.routeId);
      for (const stu of tripUpdate.stopTimeUpdate) {
        const epoch = toNumber(stu.arrival?.time) ?? toNumber(stu.departure?.time);
        if (!stu.stopId || epoch == null) continue;
        arrivals.push({
          routeId,
          stopId: stu.stopId,
          arrivalEpochSeconds: epoch,
          tripId: tripUpdate.trip.tripId ?? '',
        });
      }
    }
    cache.set(group, { fetchedAt: Date.now(), arrivals });
    return arrivals;
  })();

  inFlight.set(group, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(group);
  }
}

/** Fetches whichever feed groups are needed and returns arrivals for the given child stop ids. */
export async function getArrivalsForStops(groups: FeedGroup[], childStopIds: Set<string>): Promise<Arrival[]> {
  const results = await Promise.all(groups.map((g) => fetchFeedGroup(g)));
  return results.flat().filter((a) => childStopIds.has(a.stopId));
}

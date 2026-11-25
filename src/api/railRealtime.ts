import GtfsRealtimeBindings from 'gtfs-realtime-bindings';
import type Long from 'long';
import { fetch } from 'expo/fetch';

import { RAIL_FEED_URL, MANHATTAN_TERMINALS, type RailSystem } from '@/constants/mtaRailFeeds';

export type RailArrival = {
  routeId: string;
  rawStopId: string;
  inbound: boolean; // whether a Manhattan terminal appears later in this trip's remaining stops
  arrivalEpochSeconds: number;
  tripId: string;
};

const CACHE_TTL_MS = 20_000;
const cache = new Map<RailSystem, { fetchedAt: number; arrivals: RailArrival[] }>();
const inFlight = new Map<RailSystem, Promise<RailArrival[]>>();

function toNumber(value: number | Long | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === 'number') return value;
  return value.toNumber();
}

async function fetchSystem(system: RailSystem): Promise<RailArrival[]> {
  const cached = cache.get(system);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached.arrivals;

  const existing = inFlight.get(system);
  if (existing) return existing;

  const promise = (async () => {
    const res = await fetch(RAIL_FEED_URL[system]);
    if (!res.ok) throw new Error(`${system} feed returned ${res.status}`);
    const buffer = await res.arrayBuffer();
    const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(new Uint8Array(buffer));
    const terminals = MANHATTAN_TERMINALS[system];

    const arrivals: RailArrival[] = [];
    for (const entity of feed.entity) {
      const tripUpdate = entity.tripUpdate;
      if (!tripUpdate?.trip?.routeId || !tripUpdate.stopTimeUpdate) continue;
      const stops = tripUpdate.stopTimeUpdate;

      for (let i = 0; i < stops.length; i++) {
        const stu = stops[i];
        const epoch = toNumber(stu.arrival?.time) ?? toNumber(stu.departure?.time);
        if (!stu.stopId || epoch == null) continue;
        const inbound = stops.slice(i).some((s) => s.stopId && terminals.includes(s.stopId));
        arrivals.push({
          routeId: tripUpdate.trip.routeId,
          rawStopId: stu.stopId,
          inbound,
          arrivalEpochSeconds: epoch,
          tripId: tripUpdate.trip.tripId ?? '',
        });
      }
    }
    cache.set(system, { fetchedAt: Date.now(), arrivals });
    return arrivals;
  })();

  inFlight.set(system, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(system);
  }
}

export async function getRailArrivalsForStop(system: RailSystem, rawStopId: string): Promise<RailArrival[]> {
  const all = await fetchSystem(system);
  return all.filter((a) => a.rawStopId === rawStopId);
}

const BUSTIME_KEY = process.env.EXPO_PUBLIC_MTA_BUSTIME_KEY;
const BASE_URL = 'https://bustime-classic.mta.info/api/siri/stop-monitoring.json';

export type BusArrival = {
  routeId: string;
  directionId: 0 | 1;
  destinationName: string;
  arrivalEpochSeconds: number;
  tripId: string;
  distanceLabel: string | null; // e.g. "1 stop away" - SIRI-specific, nicer than raw ETA alone
};

type SiriStopMonitoringResponse = {
  Siri?: {
    ServiceDelivery?: {
      StopMonitoringDelivery?: Array<{
        MonitoredStopVisit?: Array<{
          MonitoredVehicleJourney?: {
            LineRef?: string;
            DirectionRef?: string;
            DestinationName?: string;
            FramedVehicleJourneyRef?: { DatedVehicleJourneyRef?: string };
            MonitoredCall?: {
              ExpectedArrivalTime?: string;
              AimedArrivalTime?: string;
              Extensions?: { Distances?: { PresentableDistance?: string } };
            };
          };
        }>;
      }>;
    };
  };
};

function stripAgencyPrefix(ref: string): string {
  const idx = ref.lastIndexOf('_');
  return idx === -1 ? ref : ref.slice(idx + 1);
}

const CACHE_TTL_MS = 15_000;
const cache = new Map<string, { fetchedAt: number; arrivals: BusArrival[] }>();
const inFlight = new Map<string, Promise<BusArrival[]>>();

export async function getBusArrivalsForStop(rawStopId: string): Promise<BusArrival[]> {
  if (!BUSTIME_KEY) return [];

  const cached = cache.get(rawStopId);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached.arrivals;

  const existing = inFlight.get(rawStopId);
  if (existing) return existing;

  const promise = (async () => {
    const url = `${BASE_URL}?key=${BUSTIME_KEY}&MonitoringRef=${encodeURIComponent(rawStopId)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`BusTime SIRI returned ${res.status}`);
    const data: SiriStopMonitoringResponse = await res.json();

    const visits = data.Siri?.ServiceDelivery?.StopMonitoringDelivery?.[0]?.MonitoredStopVisit ?? [];
    const arrivals: BusArrival[] = [];
    for (const visit of visits) {
      const journey = visit.MonitoredVehicleJourney;
      const call = journey?.MonitoredCall;
      const timeStr = call?.ExpectedArrivalTime ?? call?.AimedArrivalTime;
      if (!journey?.LineRef || !timeStr) continue;

      arrivals.push({
        routeId: stripAgencyPrefix(journey.LineRef),
        directionId: journey.DirectionRef === '1' ? 1 : 0,
        destinationName: journey.DestinationName ?? '',
        arrivalEpochSeconds: new Date(timeStr).getTime() / 1000,
        tripId: journey.FramedVehicleJourneyRef?.DatedVehicleJourneyRef ?? '',
        distanceLabel: call?.Extensions?.Distances?.PresentableDistance ?? null,
      });
    }
    cache.set(rawStopId, { fetchedAt: Date.now(), arrivals });
    return arrivals;
  })();

  inFlight.set(rawStopId, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(rawStopId);
  }
}

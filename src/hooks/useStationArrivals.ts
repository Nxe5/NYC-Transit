import { useEffect, useState } from 'react';

import { getArrivalsForStops, type Arrival } from '@/api/subwayRealtime';
import { feedGroupsForRouteIds } from '@/constants/mtaFeeds';
import type { StationProperties } from '@/components/SubwayMap';

const POLL_INTERVAL_MS = 20_000;

export function useStationArrivals(station: StationProperties | null) {
  const [arrivals, setArrivals] = useState<Arrival[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!station) {
      setArrivals([]);
      return;
    }

    let cancelled = false;
    const childStopIds = new Set(station.platforms.map((p) => `${p.stopId}${p.suffix}`));
    const groups = feedGroupsForRouteIds(station.routes.map((r) => r.id));

    async function poll() {
      setLoading(true);
      try {
        const result = await getArrivalsForStops(groups, childStopIds);
        if (!cancelled) {
          setArrivals(result.sort((a, b) => a.arrivalEpochSeconds - b.arrivalEpochSeconds));
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load arrivals');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    poll();
    const interval = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [station]);

  return { arrivals, loading, error };
}

import { useEffect, useState } from 'react';

import { getRailArrivalsForStop, type RailArrival } from '@/api/railRealtime';
import type { RailStationProperties } from '@/data/railStations';

const POLL_INTERVAL_MS = 20_000;

export function useRailArrivals(station: RailStationProperties | null) {
  const [arrivals, setArrivals] = useState<RailArrival[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!station) {
      setArrivals([]);
      return;
    }
    const { system, rawStopId } = station;
    let cancelled = false;

    async function poll() {
      setLoading(true);
      try {
        const result = await getRailArrivalsForStop(system, rawStopId);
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

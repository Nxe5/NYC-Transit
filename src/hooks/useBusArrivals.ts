import { useEffect, useState } from 'react';

import { getBusArrivalsForStop, type BusArrival } from '@/api/busRealtime';
import type { BusStopProperties } from '@/data/busStops';

const POLL_INTERVAL_MS = 15_000;

export function useBusArrivals(stop: BusStopProperties | null) {
  const [arrivals, setArrivals] = useState<BusArrival[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!stop) {
      setArrivals([]);
      return;
    }
    const { rawStopId } = stop;
    let cancelled = false;

    async function poll() {
      setLoading(true);
      try {
        const result = await getBusArrivalsForStop(rawStopId);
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
  }, [stop]);

  return { arrivals, loading, error };
}

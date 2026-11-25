import { useEffect, useRef } from 'react';

import { useSelectionsStore } from '@/store/selectionsStore';
import { getStationById } from '@/data/allStations';
import { useUserLocation } from '@/hooks/useUserLocation';
import { haversineMeters } from '@/geofencing/distanceEngine';
import { getArrivalsForStops } from '@/api/subwayRealtime';
import { feedGroupsForRouteIds } from '@/constants/mtaFeeds';
import { getRailArrivalsForStop } from '@/api/railRealtime';
import { getBusArrivalsForStop } from '@/api/busRealtime';
import { presentNow } from '@/notifications/notifier';

const POLL_INTERVAL_MS = 30_000;
const PROXIMITY_RESET_FACTOR = 1.5; // must move this far back out past the threshold before re-arming
const SCHEDULE_COOLDOWN_MS = 15 * 60_000;

function isWithinScheduleWindow(days: number[], start: string, end: string, now: Date): boolean {
  if (!days.includes(now.getDay())) return false;
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return hhmm >= start && hhmm <= end;
}

type NextMatch = { routeId: string; routeName: string; tripId: string; arrivalEpochSeconds: number } | null;

async function nextMatchingArrival(
  station: NonNullable<ReturnType<typeof getStationById>>,
  trackRouteId: string | null,
  trackDirection: string | null
): Promise<NextMatch> {
  if (station.properties.system === 'subway') {
    const routeIds = trackRouteId ? [trackRouteId] : station.properties.routes.map((r) => r.id);
    const groups = feedGroupsForRouteIds(routeIds);
    const childStopIds = new Set(
      station.properties.platforms.filter((p) => !trackDirection || p.compass === trackDirection).map((p) => `${p.stopId}${p.suffix}`)
    );
    if (groups.length === 0 || childStopIds.size === 0) return null;

    const arrivals = await getArrivalsForStops(groups, childStopIds);
    const matching = arrivals
      .filter((a) => !trackRouteId || a.routeId === trackRouteId)
      .sort((a, b) => a.arrivalEpochSeconds - b.arrivalEpochSeconds);
    const next = matching[0];
    if (!next) return null;
    const route = station.properties.routes.find((r) => r.id === next.routeId);
    return { routeId: next.routeId, routeName: route?.name ?? next.routeId, tripId: next.tripId, arrivalEpochSeconds: next.arrivalEpochSeconds };
  }

  if (station.properties.system === 'bus') {
    const matchingDirectionIds = new Set(
      station.properties.platforms.filter((p) => !trackDirection || p.compass === trackDirection).map((p) => p.directionId)
    );
    if (matchingDirectionIds.size === 0) return null;

    const arrivals = await getBusArrivalsForStop(station.properties.rawStopId);
    const matching = arrivals
      .filter((a) => (!trackRouteId || a.routeId === trackRouteId) && matchingDirectionIds.has(a.directionId))
      .sort((a, b) => a.arrivalEpochSeconds - b.arrivalEpochSeconds);
    const next = matching[0];
    if (!next) return null;
    const route = station.properties.routes.find((r) => r.id === next.routeId);
    return { routeId: next.routeId, routeName: route?.name ?? next.routeId, tripId: next.tripId, arrivalEpochSeconds: next.arrivalEpochSeconds };
  }

  // Rail: direction comes from each platform's precomputed inbound flag, not a child stop id.
  const matchingInboundValues = new Set(
    station.properties.platforms.filter((p) => !trackDirection || p.compass === trackDirection).map((p) => p.inbound)
  );
  if (matchingInboundValues.size === 0) return null;

  const arrivals = await getRailArrivalsForStop(station.properties.system, station.properties.rawStopId);
  const matching = arrivals
    .filter((a) => (!trackRouteId || a.routeId === trackRouteId) && matchingInboundValues.has(a.inbound))
    .sort((a, b) => a.arrivalEpochSeconds - b.arrivalEpochSeconds);
  const next = matching[0];
  if (!next) return null;
  const route = station.properties.routes.find((r) => r.id === next.routeId);
  return { routeId: next.routeId, routeName: route?.name ?? next.routeId, tripId: next.tripId, arrivalEpochSeconds: next.arrivalEpochSeconds };
}

/**
 * Foreground-only monitoring loop (per the Expo Go geofencing constraint): checks
 * proximity and scheduled-arrival conditions for every selection with that feature
 * enabled, while this hook is mounted (i.e. while the app is open).
 */
export function useSelectionsMonitor() {
  const selections = useSelectionsStore((s) => s.selections);
  const configs = useSelectionsStore((s) => s.configs);
  const location = useUserLocation();

  const proximityArmed = useRef(new Map<string, boolean>());
  const scheduleLastFired = useRef(new Map<string, { tripId: string; firedAt: number }>());

  useEffect(() => {
    let cancelled = false;

    async function tick() {
      const now = new Date();

      for (const selection of selections) {
        const config = configs[selection.stopId];
        const station = getStationById(selection.stopId);
        if (!config || !station) continue;

        if (config.proximityEnabled && location.coords) {
          const [lon, lat] = station.geometry.coordinates;
          const distance = haversineMeters(location.coords, { latitude: lat, longitude: lon });
          const armed = proximityArmed.current.get(selection.stopId) ?? true;
          if (distance <= config.proximityThresholdMeters && armed) {
            proximityArmed.current.set(selection.stopId, false);
            presentNow('Approaching your stop', `You're near ${station.properties.name}.`);
          } else if (distance > config.proximityThresholdMeters * PROXIMITY_RESET_FACTOR && !armed) {
            proximityArmed.current.set(selection.stopId, true);
          }
        }

        if (config.scheduleEnabled && isWithinScheduleWindow(config.scheduleDays, config.scheduleStart, config.scheduleEnd, now)) {
          try {
            const next = await nextMatchingArrival(station, config.trackRouteId, config.trackDirection);
            if (!next) continue;

            const etaMinutes = (next.arrivalEpochSeconds * 1000 - Date.now()) / 60000;
            if (etaMinutes < 0 || etaMinutes > config.scheduleThresholdMinutes) continue;

            const last = scheduleLastFired.current.get(selection.stopId);
            const onCooldown = last && last.tripId === next.tripId && Date.now() - last.firedAt < SCHEDULE_COOLDOWN_MS;
            if (onCooldown) continue;

            scheduleLastFired.current.set(selection.stopId, { tripId: next.tripId, firedAt: Date.now() });
            presentNow(
              `${next.routeName} train arriving soon`,
              `${next.routeName} at ${station.properties.name} is ${Math.round(etaMinutes)} min away.`
            );
          } catch {
            // Feed hiccup - skip this tick, try again next poll.
          }
        }
      }
    }

    tick();
    const interval = setInterval(() => {
      if (!cancelled) tick();
    }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selections, configs, location.coords]);
}

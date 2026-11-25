import { subwayStationById } from '@/data/subwayStations';
import { railStationById } from '@/data/railStations';

/** Looks up a selection's full station data regardless of which system (subway/rail) it belongs to. */
export function getStationById(stopId: string) {
  return subwayStationById.get(stopId) ?? railStationById.get(stopId);
}

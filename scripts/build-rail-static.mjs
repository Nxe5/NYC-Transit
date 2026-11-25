// One-off build script: converts MTA's official static LIRR + Metro-North GTFS feeds
// (http://web.mta.info/developers/data/lirr/google_transit.zip and .../mnr/google_transit.zip,
// extracted to /tmp/gtfs_lirr and /tmp/gtfs_mnr) into bundled GeoJSON for the Rail tab.
//
// Structurally different from subway: LIRR/MNR stops are NOT split into parent/child
// platforms with N/S suffixes - each stop_id is one station, and direction comes from
// trips.direction_id (0/1). Station "platforms" here are keyed by direction_id instead
// of a stop-id suffix, with compass bearing computed the same way (adjacent station
// along a representative trip in that direction).
import { parse } from 'csv-parse/sync';
import { readFileSync, writeFileSync } from 'node:fs';

const OUT_DIR = new URL('../src/assets/gtfs-static/', import.meta.url);

// Manhattan-side terminal stop_ids per system - used to classify each platform (and,
// at runtime, each live arrival) as inbound-to-Manhattan vs outbound, since GTFS-RT
// often omits trip.direction_id but reliably includes the remaining stop list.
const SYSTEMS = [
  {
    system: 'LIRR',
    dir: '/tmp/gtfs_lirr',
    manhattanTerminals: ['237', '349'], // Penn Station, Grand Central (Madison)
    routeAbbrev: {
      1: 'BAB', 2: 'HEM', 3: 'OYS', 4: 'RON', 5: 'MTK', 6: 'LBH',
      7: 'FR', 8: 'WHP', 9: 'PW', 10: 'PJ', 11: 'BEL', 12: 'CTZ', 13: 'GRN',
    },
  },
  {
    system: 'MNR',
    dir: '/tmp/gtfs_mnr',
    manhattanTerminals: ['1'], // Grand Central
    routeAbbrev: { 1: 'HUD', 2: 'HAR', 3: 'NH', 4: 'NC', 5: 'DAN', 6: 'WAT' },
  },
];

function readCsv(dir, name) {
  const text = readFileSync(`${dir}/${name}`, 'utf-8');
  return parse(text, { columns: true, skip_empty_lines: true, bom: true });
}

function bearingDeg(from, to) {
  const avgLatRad = ((from.lat + to.lat) / 2) * (Math.PI / 180);
  const dx = (to.lon - from.lon) * Math.cos(avgLatRad);
  const dy = to.lat - from.lat;
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  return deg < 0 ? deg + 360 : deg;
}
function compassFromBearing(deg) {
  if (deg >= 315 || deg < 45) return 'N';
  if (deg < 135) return 'E';
  if (deg < 225) return 'S';
  return 'W';
}

const stationFeatures = [];
const lineFeatures = [];

for (const { system, dir, routeAbbrev, manhattanTerminals } of SYSTEMS) {
  const routes = readCsv(dir, 'routes.txt');
  const routeById = new Map(
    routes.map((r) => [
      r.route_id,
      { color: `#${r.route_color || '000000'}`, name: routeAbbrev[r.route_id] ?? r.route_id },
    ])
  );

  const stops = readCsv(dir, 'stops.txt');
  const stationMeta = new Map(stops.map((s) => [s.stop_id, { name: s.stop_name, lat: Number(s.stop_lat), lon: Number(s.stop_lon) }]));

  const trips = readCsv(dir, 'trips.txt');
  const routeByTrip = new Map();
  const directionByTrip = new Map();
  const routeByShape = new Map();
  for (const t of trips) {
    routeByTrip.set(t.trip_id, t.route_id);
    directionByTrip.set(t.trip_id, t.direction_id);
    if (!routeByShape.has(t.shape_id)) routeByShape.set(t.shape_id, t.route_id);
  }

  const stopTimes = readCsv(dir, 'stop_times.txt');
  const routeIdsByStation = new Map();
  const candidateTripsByDirection = new Map(); // "stopId|directionId" -> Set<tripId>
  const tripSequences = new Map(); // tripId -> [{seq, stopId}]
  for (const row of stopTimes) {
    const routeId = routeByTrip.get(row.trip_id);
    if (!routeId || !stationMeta.has(row.stop_id)) continue;

    const set = routeIdsByStation.get(row.stop_id) ?? new Set();
    set.add(routeId);
    routeIdsByStation.set(row.stop_id, set);

    const directionId = directionByTrip.get(row.trip_id);
    const dirKey = `${row.stop_id}|${directionId}`;
    const candidates = candidateTripsByDirection.get(dirKey) ?? new Set();
    candidates.add(row.trip_id);
    candidateTripsByDirection.set(dirKey, candidates);

    const seqArr = tripSequences.get(row.trip_id) ?? [];
    seqArr.push({ seq: Number(row.stop_sequence), stopId: row.stop_id });
    tripSequences.set(row.trip_id, seqArr);
  }

  const platformsByStation = new Map();
  for (const [key, candidateTripIds] of candidateTripsByDirection) {
    const [stopId, directionId] = key.split('|');

    // Many trips terminate at major hubs (e.g. most LIRR trains end at Jamaica) -
    // picking an arbitrary candidate risks picking one that stops here, with no
    // onward stops to tell direction/terminal-proximity from. Pick whichever
    // candidate has the longest remaining tail past this station instead.
    let bestSequence = null;
    let bestIdx = -1;
    let bestTail = -1;
    for (const tripId of candidateTripIds) {
      const sequence = tripSequences.get(tripId).slice().sort((a, b) => a.seq - b.seq);
      const idx = sequence.findIndex((s) => s.stopId === stopId);
      if (idx === -1) continue;
      const tail = sequence.length - 1 - idx;
      if (tail > bestTail) {
        bestTail = tail;
        bestSequence = sequence;
        bestIdx = idx;
      }
    }
    if (!bestSequence || bestIdx === -1) continue;
    const sequence = bestSequence;
    const idx = bestIdx;

    let bearing;
    if (idx + 1 < sequence.length) {
      bearing = bearingDeg(stationMeta.get(stopId), stationMeta.get(sequence[idx + 1].stopId));
    } else if (idx - 1 >= 0) {
      bearing = bearingDeg(stationMeta.get(sequence[idx - 1].stopId), stationMeta.get(stopId));
    } else {
      continue;
    }

    const inbound = sequence.slice(idx).some((s) => manhattanTerminals.includes(s.stopId));
    const list = platformsByStation.get(stopId) ?? [];
    list.push({ directionId: Number(directionId), compass: compassFromBearing(bearing), inbound });
    platformsByStation.set(stopId, list);
  }

  for (const [stopId, meta] of stationMeta) {
    const routeIds = Array.from(routeIdsByStation.get(stopId) ?? []);
    if (routeIds.length === 0) continue; // station exists in stops.txt but never served (e.g. a yard)
    const stationRoutes = routeIds
      .map((id) => routeById.get(id))
      .filter(Boolean)
      .map((r, i) => ({ id: routeIds[i], color: r.color, name: r.name }));

    stationFeatures.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [meta.lon, meta.lat] },
      properties: {
        stopId: `${system}-${stopId}`,
        system,
        rawStopId: stopId,
        name: meta.name,
        routes: stationRoutes,
        platforms: platformsByStation.get(stopId) ?? [],
      },
    });
  }

  const shapeRows = readCsv(dir, 'shapes.txt');
  const pointsByShape = new Map();
  for (const row of shapeRows) {
    const arr = pointsByShape.get(row.shape_id) ?? [];
    arr.push({ seq: Number(row.shape_pt_sequence), lat: Number(row.shape_pt_lat), lon: Number(row.shape_pt_lon) });
    pointsByShape.set(row.shape_id, arr);
  }
  const seenByRoute = new Map();
  for (const [shapeId, pts] of pointsByShape) {
    const routeId = routeByShape.get(shapeId);
    if (!routeId) continue;
    pts.sort((a, b) => a.seq - b.seq);
    const rounded = pts.map((p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join(';');
    const seen = seenByRoute.get(routeId) ?? new Set();
    if (seen.has(rounded)) continue;
    seen.add(rounded);
    seenByRoute.set(routeId, seen);

    const route = routeById.get(routeId) ?? { color: '#000000', name: routeId };
    lineFeatures.push({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: pts.map((p) => [p.lon, p.lat]) },
      properties: { system, routeId, stroke: route.color, name: route.name },
    });
  }

  console.log(`${system}: ${stationMeta.size} stops in file, ${routeIdsByStation.size} served, ${seenByRoute.size} routes`);
}

writeFileSync(new URL('rail-stations.json', OUT_DIR), JSON.stringify({ type: 'FeatureCollection', features: stationFeatures }));
writeFileSync(new URL('rail-lines.json', OUT_DIR), JSON.stringify({ type: 'FeatureCollection', features: lineFeatures }));
console.log(`total rail stations: ${stationFeatures.length}, line path variants: ${lineFeatures.length}`);

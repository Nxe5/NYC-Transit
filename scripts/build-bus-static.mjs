// One-off build script: converts MTA's official static bus GTFS feeds (5 NYCT borough
// feeds + MTA Bus Company) into bundled GeoJSON for the Bus tab.
//
// Scale is why this differs from subway/rail: ~14.4k stops and ~7.4M stop_times rows
// combined. To keep memory bounded, each file is streamed TWICE: pass 1 just collects
// a few candidate trip_ids per (stop, direction) key (without storing full sequences);
// pass 2 builds full stop sequences for ONLY those candidate trips. This avoids holding
// every trip's sequence (which, at this scale, would be most of the 7.4M rows again).
import { parse } from 'csv-parse/sync';
import { createInterface } from 'node:readline';
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';

const OUT_DIR = new URL('../src/assets/gtfs-static/', import.meta.url);
const CANDIDATES_PER_KEY = 3;

const SOURCES = [
  '/tmp/gtfs_bus_bronx',
  '/tmp/gtfs_bus_brooklyn',
  '/tmp/gtfs_bus_manhattan',
  '/tmp/gtfs_bus_queens',
  '/tmp/gtfs_bus_si',
  '/tmp/gtfs_bus_mtabc',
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

async function forEachLine(path, onLine) {
  const rl = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  let isHeader = true;
  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (line) onLine(line);
  }
}

const routeById = new Map(); // routeId -> {color, name}
const stationMeta = new Map(); // stopId -> {name, lat, lon}
const routeIdsByStation = new Map(); // stopId -> Set<routeId>
const candidateTripsByKey = new Map(); // "stopId|directionId" -> Set<tripId> (capped)
const sequencesByDirKey = new Map(); // "stopId|directionId" -> best {sequence, idx, headsign}
const busLineFeatures = [];
const busSeenByRoute = new Map(); // routeId -> Set<roundedPathHash>, deduped globally across boroughs

for (const dir of SOURCES) {
  console.log(`--- ${dir} ---`);
  const routes = readCsv(dir, 'routes.txt');
  for (const r of routes) {
    if (!routeById.has(r.route_id)) routeById.set(r.route_id, { color: `#${r.route_color || '666666'}`, name: r.route_short_name || r.route_id });
  }

  const stops = readCsv(dir, 'stops.txt');
  for (const s of stops) {
    if (!stationMeta.has(s.stop_id)) stationMeta.set(s.stop_id, { name: s.stop_name, lat: Number(s.stop_lat), lon: Number(s.stop_lon) });
  }

  const trips = readCsv(dir, 'trips.txt');
  const routeByTrip = new Map();
  const directionByTrip = new Map();
  const headsignByTrip = new Map();
  const routeByShape = new Map();
  for (const t of trips) {
    routeByTrip.set(t.trip_id, t.route_id);
    directionByTrip.set(t.trip_id, t.direction_id);
    headsignByTrip.set(t.trip_id, t.trip_headsign);
    if (t.shape_id && !routeByShape.has(t.shape_id)) routeByShape.set(t.shape_id, t.route_id);
  }

  // Pass 1: route membership + capped candidate trip ids per (stop, direction).
  await forEachLine(`${dir}/stop_times.txt`, (line) => {
    const comma1 = line.indexOf(',');
    const comma2 = line.indexOf(',', comma1 + 1);
    const comma3 = line.indexOf(',', comma2 + 1);
    const comma4 = line.indexOf(',', comma3 + 1);
    const tripId = line.slice(0, comma1);
    const stopId = line.slice(comma3 + 1, comma4);
    const routeId = routeByTrip.get(tripId);
    if (!routeId || !stationMeta.has(stopId)) return;

    const set = routeIdsByStation.get(stopId) ?? new Set();
    set.add(routeId);
    routeIdsByStation.set(stopId, set);

    const directionId = directionByTrip.get(tripId);
    const key = `${stopId}|${directionId}`;
    const candidates = candidateTripsByKey.get(key) ?? new Set();
    if (candidates.size < CANDIDATES_PER_KEY) candidates.add(tripId);
    candidateTripsByKey.set(key, candidates);
  });

  const neededTripIds = new Set();
  for (const set of candidateTripsByKey.values()) for (const t of set) neededTripIds.add(t);

  // Pass 2: full sequences, but only for candidate trips (bounded set).
  const tripSequences = new Map();
  await forEachLine(`${dir}/stop_times.txt`, (line) => {
    const comma1 = line.indexOf(',');
    const tripId = line.slice(0, comma1);
    if (!neededTripIds.has(tripId)) return;
    const comma2 = line.indexOf(',', comma1 + 1);
    const comma3 = line.indexOf(',', comma2 + 1);
    const comma4 = line.indexOf(',', comma3 + 1);
    const comma5 = line.indexOf(',', comma4 + 1);
    const stopId = line.slice(comma3 + 1, comma4);
    const stopSequence = line.slice(comma4 + 1, comma5 === -1 ? undefined : comma5);
    const arr = tripSequences.get(tripId) ?? [];
    arr.push({ seq: Number(stopSequence), stopId });
    tripSequences.set(tripId, arr);
  });

  for (const [key, candidateTripIds] of candidateTripsByKey) {
    if (sequencesByDirKey.has(key)) continue; // resolved by an earlier source dir already
    const [stopId] = key.split('|');
    let best = null;
    for (const tripId of candidateTripIds) {
      const sequence = (tripSequences.get(tripId) ?? []).slice().sort((a, b) => a.seq - b.seq);
      const idx = sequence.findIndex((s) => s.stopId === stopId);
      if (idx === -1) continue;
      const tail = sequence.length - 1 - idx;
      if (!best || tail > best.tail) best = { tail, sequence, idx, headsign: headsignByTrip.get(tripId) ?? null };
    }
    if (best) sequencesByDirKey.set(key, best);
  }

  // Line geometry for this source's routes, deduped globally (routes can repeat across boroughs).
  const shapeRows = readCsv(dir, 'shapes.txt');
  const pointsByShape = new Map();
  for (const row of shapeRows) {
    const arr = pointsByShape.get(row.shape_id) ?? [];
    arr.push({ seq: Number(row.shape_pt_sequence), lat: Number(row.shape_pt_lat), lon: Number(row.shape_pt_lon) });
    pointsByShape.set(row.shape_id, arr);
  }
  for (const [shapeId, pts] of pointsByShape) {
    const routeId = routeByShape.get(shapeId);
    if (!routeId) continue;
    pts.sort((a, b) => a.seq - b.seq);
    const rounded = pts.map((p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join(';');
    const seen = busSeenByRoute.get(routeId) ?? new Set();
    if (seen.has(rounded)) continue;
    seen.add(rounded);
    busSeenByRoute.set(routeId, seen);

    const route = routeById.get(routeId) ?? { color: '#666666', name: routeId };
    busLineFeatures.push({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: pts.map((p) => [p.lon, p.lat]) },
      properties: { routeId, stroke: route.color, name: route.name },
    });
  }

  console.log(`  stops so far: ${stationMeta.size}, routes so far: ${routeById.size}`);
}

const platformsByStation = new Map();
for (const [key, best] of sequencesByDirKey) {
  const [stopId, directionId] = key.split('|');
  const { sequence, idx, headsign } = best;
  let bearing;
  if (idx + 1 < sequence.length) {
    bearing = bearingDeg(stationMeta.get(stopId), stationMeta.get(sequence[idx + 1].stopId));
  } else if (idx - 1 >= 0) {
    bearing = bearingDeg(stationMeta.get(sequence[idx - 1].stopId), stationMeta.get(stopId));
  } else {
    continue;
  }
  const list = platformsByStation.get(stopId) ?? [];
  list.push({ directionId: Number(directionId), compass: compassFromBearing(bearing), headsign });
  platformsByStation.set(stopId, list);
}

const stationFeatures = [];
for (const [stopId, meta] of stationMeta) {
  const routeIds = Array.from(routeIdsByStation.get(stopId) ?? []);
  if (routeIds.length === 0) continue;
  const stationRoutes = routeIds.map((id) => {
    const r = routeById.get(id) ?? { color: '#666666', name: id };
    return { id, color: r.color, name: r.name };
  });

  stationFeatures.push({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [meta.lon, meta.lat] },
    properties: {
      stopId: `BUS-${stopId}`,
      system: 'bus',
      rawStopId: stopId,
      name: meta.name,
      routes: stationRoutes,
      platforms: platformsByStation.get(stopId) ?? [],
    },
  });
}

writeFileSync(new URL('bus-stops.json', OUT_DIR), JSON.stringify({ type: 'FeatureCollection', features: stationFeatures }));
writeFileSync(new URL('bus-lines.json', OUT_DIR), JSON.stringify({ type: 'FeatureCollection', features: busLineFeatures }));
console.log(`total bus stops: ${stationFeatures.length}, line path variants: ${busLineFeatures.length}, routes: ${routeById.size}`);

// One-off build script: converts MTA's official static subway GTFS feed
// (http://web.mta.info/developers/data/nyct/subway/google_transit.zip, extracted to /tmp/gtfs)
// into small GeoJSON assets bundled with the app. Re-run manually if MTA publishes
// a new static feed (station list / route geometry rarely changes).
import { parse } from 'csv-parse/sync';
import { createInterface } from 'node:readline';
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';

const GTFS_DIR = '/tmp/gtfs';
const OUT_DIR = new URL('../src/assets/gtfs-static/', import.meta.url);

function readCsv(name) {
  const text = readFileSync(`${GTFS_DIR}/${name}`, 'utf-8');
  return parse(text, { columns: true, skip_empty_lines: true });
}

// Routes: id -> display color/name/sort order. Express variants (6X/7X/FX) share their
// base route's color in MTA's palette, so we dedupe a station's served routes by color,
// not by route_id, to avoid showing two identically-colored segments on one circle.
const routes = readCsv('routes.txt');
const routeById = new Map(
  routes.map((r) => [
    r.route_id,
    {
      color: `#${r.route_color || '000000'}`,
      name: r.route_short_name || r.route_id,
      sortOrder: Number(r.route_sort_order ?? 999),
    },
  ])
);

// stops.txt: parent stations (location_type === '1') + child-stop -> parent map
const stops = readCsv('stops.txt');
const parentByChildStop = new Map();
const stationMeta = new Map(); // parentId -> {name, lat, lon}
for (const s of stops) {
  if (s.location_type === '1') {
    stationMeta.set(s.stop_id, { name: s.stop_name, lat: Number(s.stop_lat), lon: Number(s.stop_lon) });
  } else if (s.parent_station) {
    parentByChildStop.set(s.stop_id, s.parent_station);
  }
}

// trips.txt: trip_id -> route_id, and shape_id -> route_id
const trips = readCsv('trips.txt');
const routeByTrip = new Map();
const routeByShape = new Map();
for (const t of trips) {
  routeByTrip.set(t.trip_id, t.route_id);
  if (!routeByShape.has(t.shape_id)) routeByShape.set(t.shape_id, t.route_id);
}

// stop_times.txt (~560k rows): stream line-by-line to build (1) station -> serving
// route_ids, (2) a sample trip per (station, N/S child-stop suffix) and each trip's
// full stop sequence, used below to compute each platform's real-world compass
// direction (NYC's GTFS "N"/"S" suffix is a service convention - e.g. the L and 7
// trains run geographically east-west, not north-south).
// Plain unquoted CSV (verified: no embedded commas), so a manual split is safe and
// much faster than a full CSV parse for a file this size.
const routeIdsByStation = new Map();
const childStopSampleTrip = new Map(); // "parentId|N" or "parentId|S" -> sample tripId
const tripSequences = new Map(); // tripId -> [{seq, parentId}]
await new Promise((resolve, reject) => {
  const rl = createInterface({ input: createReadStream(`${GTFS_DIR}/stop_times.txt`), crlfDelay: Infinity });
  let isHeader = true;
  rl.on('line', (line) => {
    if (isHeader) {
      isHeader = false;
      return;
    }
    const comma1 = line.indexOf(',');
    const comma2 = line.indexOf(',', comma1 + 1);
    const tripId = line.slice(0, comma1);
    const stopId = line.slice(comma1 + 1, comma2);
    const stopSequence = line.slice(line.lastIndexOf(',') + 1);
    const routeId = routeByTrip.get(tripId);
    if (!routeId) return;
    const parentId = parentByChildStop.get(stopId) ?? stopId;
    if (!stationMeta.has(parentId)) return;

    const set = routeIdsByStation.get(parentId) ?? new Set();
    set.add(routeId);
    routeIdsByStation.set(parentId, set);

    const suffix = stopId.slice(-1);
    if (suffix === 'N' || suffix === 'S') {
      const key = `${parentId}|${suffix}`;
      if (!childStopSampleTrip.has(key)) childStopSampleTrip.set(key, tripId);
    }

    const seqArr = tripSequences.get(tripId) ?? [];
    seqArr.push({ seq: Number(stopSequence), parentId });
    tripSequences.set(tripId, seqArr);
  });
  rl.on('close', resolve);
  rl.on('error', reject);
});

// Express variants (6X/7X/FX) are the same rider-facing route as their base letter/number,
// so collapse those - but NOT routes that merely happen to share a trunk-line color
// (1/2/3 are all red, 4/5/6 all green, etc.) - those stay as distinct segments.
function normalizeRouteId(routeId) {
  if (routeId.endsWith('X') && routeById.has(routeId.slice(0, -1))) return routeId.slice(0, -1);
  return routeId;
}

// Planar bearing is accurate enough for NYC's small geographic extent (no need for
// great-circle math). 0=N, 90=E, 180=S, 270=W.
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

// Resolve each (station, suffix) platform's real compass direction from its sample
// trip's actual stop geometry (adjacent station along that specific trip).
const platformsByStation = new Map(); // parentId -> [{suffix, compass}]
for (const [key, tripId] of childStopSampleTrip) {
  const [parentId, suffix] = key.split('|');
  const sequence = tripSequences.get(tripId);
  const idx = sequence.findIndex((s) => s.parentId === parentId);
  if (idx === -1) continue;

  let bearing;
  if (idx + 1 < sequence.length) {
    bearing = bearingDeg(stationMeta.get(parentId), stationMeta.get(sequence[idx + 1].parentId));
  } else if (idx - 1 >= 0) {
    bearing = bearingDeg(stationMeta.get(sequence[idx - 1].parentId), stationMeta.get(parentId));
  } else {
    continue; // single-stop trip - shouldn't happen in practice
  }

  const list = platformsByStation.get(parentId) ?? [];
  list.push({ stopId: parentId, suffix, compass: compassFromBearing(bearing) });
  platformsByStation.set(parentId, list);
}

function combinedRoutesFor(memberIds) {
  const byRoute = new Map(); // normalized route id -> {color, name, sortOrder}
  for (const memberId of memberIds) {
    for (const routeId of routeIdsByStation.get(memberId) ?? []) {
      const normalized = normalizeRouteId(routeId);
      const r = routeById.get(normalized);
      if (r) byRoute.set(normalized, r);
    }
  }
  return Array.from(byRoute.entries())
    .sort((a, b) => a[1].sortOrder - b[1].sortOrder)
    .map(([id, r]) => ({ id, color: r.color, name: r.name }));
}

// Large interchange complexes (Times Sq, Columbus Circle, Atlantic Av-Barclays, etc.)
// are split across multiple parent stations in GTFS, connected via transfers.txt
// cross-station rows (from_stop_id != to_stop_id). Union-find them into one cluster
// so the map shows a single merged circle instead of several overlapping dots.
const clusterParent = new Map(Array.from(stationMeta.keys(), (id) => [id, id]));
function find(id) {
  while (clusterParent.get(id) !== id) {
    clusterParent.set(id, clusterParent.get(clusterParent.get(id)));
    id = clusterParent.get(id);
  }
  return id;
}
function union(a, b) {
  const rootA = find(a);
  const rootB = find(b);
  if (rootA !== rootB) clusterParent.set(rootA, rootB);
}

const transfers = readCsv('transfers.txt');
for (const t of transfers) {
  if (t.from_stop_id !== t.to_stop_id && stationMeta.has(t.from_stop_id) && stationMeta.has(t.to_stop_id)) {
    union(t.from_stop_id, t.to_stop_id);
  }
}

const membersByCluster = new Map(); // root id -> [memberStopIds]
for (const id of stationMeta.keys()) {
  const root = find(id);
  const list = membersByCluster.get(root) ?? [];
  list.push(id);
  membersByCluster.set(root, list);
}

const stationFeatures = [];
for (const members of membersByCluster.values()) {
  members.sort();
  const representativeId = members[0];
  const meta = stationMeta.get(representativeId);
  const lat = members.reduce((sum, id) => sum + stationMeta.get(id).lat, 0) / members.length;
  const lon = members.reduce((sum, id) => sum + stationMeta.get(id).lon, 0) / members.length;
  const platforms = members.flatMap((id) => platformsByStation.get(id) ?? []);

  stationFeatures.push({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lon, lat] },
    properties: {
      stopId: representativeId,
      system: 'subway',
      memberStopIds: members,
      name: meta.name,
      routes: combinedRoutesFor(members),
      platforms,
    },
  });
}

writeFileSync(
  new URL('subway-stations.json', OUT_DIR),
  JSON.stringify({ type: 'FeatureCollection', features: stationFeatures })
);
console.log(`stations: ${stationFeatures.length}`);

// Line geometry: shapes.txt grouped by shape_id, deduped per-route (many trips share a path).
const shapeRows = readCsv('shapes.txt');
const pointsByShape = new Map();
for (const row of shapeRows) {
  const arr = pointsByShape.get(row.shape_id) ?? [];
  arr.push({ seq: Number(row.shape_pt_sequence), lat: Number(row.shape_pt_lat), lon: Number(row.shape_pt_lon) });
  pointsByShape.set(row.shape_id, arr);
}

const seenByRoute = new Map();
const lineFeatures = [];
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
    // react-native-maps' <Geojson> reads per-feature line color from a property
    // literally named "stroke" (and width from "stroke-width") - see Geojson.tsx getColor().
    properties: { routeId, stroke: route.color, name: route.name },
  });
}

writeFileSync(
  new URL('subway-lines.json', OUT_DIR),
  JSON.stringify({ type: 'FeatureCollection', features: lineFeatures })
);
console.log(`line path variants (deduped): ${lineFeatures.length}`);

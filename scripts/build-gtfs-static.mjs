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

// stop_times.txt (~560k rows): stream line-by-line to build station -> serving route_ids.
// Plain unquoted CSV (verified: no embedded commas), so a manual split is safe and much
// faster than a full CSV parse for a file this size.
const routeIdsByStation = new Map();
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
    const routeId = routeByTrip.get(tripId);
    if (!routeId) return;
    const parentId = parentByChildStop.get(stopId) ?? stopId;
    if (!stationMeta.has(parentId)) return;
    const set = routeIdsByStation.get(parentId) ?? new Set();
    set.add(routeId);
    routeIdsByStation.set(parentId, set);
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

const stationFeatures = [];
for (const [stopId, meta] of stationMeta) {
  const routeIds = Array.from(routeIdsByStation.get(stopId) ?? []);
  const byRoute = new Map(); // normalized route id -> {color, name, sortOrder}
  for (const routeId of routeIds) {
    const normalized = normalizeRouteId(routeId);
    const r = routeById.get(normalized);
    if (!r) continue;
    byRoute.set(normalized, r);
  }
  const servingRoutes = Array.from(byRoute.values())
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) => ({ color: r.color, name: r.name }));

  stationFeatures.push({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [meta.lon, meta.lat] },
    properties: { stopId, name: meta.name, routes: servingRoutes },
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

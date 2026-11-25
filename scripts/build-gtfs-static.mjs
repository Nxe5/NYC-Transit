// One-off build script: converts MTA's official static subway GTFS feed
// (http://web.mta.info/developers/data/nyct/subway/google_transit.zip, extracted to /tmp/gtfs)
// into small GeoJSON assets bundled with the app. Re-run manually if MTA publishes
// a new static feed (station list / route geometry rarely changes).
import { parse } from 'csv-parse/sync';
import { readFileSync, writeFileSync } from 'node:fs';

const GTFS_DIR = '/tmp/gtfs';
const OUT_DIR = new URL('../src/assets/gtfs-static/', import.meta.url);

function readCsv(name) {
  const text = readFileSync(`${GTFS_DIR}/${name}`, 'utf-8');
  return parse(text, { columns: true, skip_empty_lines: true });
}

// 1. Stations: parent stations only (location_type === '1'), not per-direction platform rows.
const stops = readCsv('stops.txt');
const stations = stops
  .filter((s) => s.location_type === '1')
  .map((s) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [Number(s.stop_lon), Number(s.stop_lat)] },
    properties: { stopId: s.stop_id, name: s.stop_name },
  }));

const stationsGeoJson = { type: 'FeatureCollection', features: stations };
writeFileSync(new URL('subway-stations.json', OUT_DIR), JSON.stringify(stationsGeoJson));
console.log(`stations: ${stations.length}`);

// 2. Routes: id -> display color/name
const routes = readCsv('routes.txt');
const routeById = new Map(
  routes.map((r) => [r.route_id, { color: `#${r.route_color || '000000'}`, name: r.route_short_name || r.route_id }])
);

// 3. shape_id -> route_id, via trips.txt (first trip wins; consistent per shape in practice)
const trips = readCsv('trips.txt');
const routeByShape = new Map();
for (const t of trips) {
  if (!routeByShape.has(t.shape_id)) routeByShape.set(t.shape_id, t.route_id);
}

// 4. shapes.txt: group ordered points by shape_id
const shapeRows = readCsv('shapes.txt');
const pointsByShape = new Map();
for (const row of shapeRows) {
  const arr = pointsByShape.get(row.shape_id) ?? [];
  arr.push({ seq: Number(row.shape_pt_sequence), lat: Number(row.shape_pt_lat), lon: Number(row.shape_pt_lon) });
  pointsByShape.set(row.shape_id, arr);
}

// 5. Dedup near-identical trip-shape variants per route (many trips share the same path).
//    Round to ~5m precision and hash the full point sequence; keep first occurrence per route.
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

const linesGeoJson = { type: 'FeatureCollection', features: lineFeatures };
writeFileSync(new URL('subway-lines.json', OUT_DIR), JSON.stringify(linesGeoJson));
console.log(`line path variants (deduped): ${lineFeatures.length}`);

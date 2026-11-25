import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('nyc-transit.db');

db.execSync(`
  CREATE TABLE IF NOT EXISTS selections (
    stop_id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    added_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS monitoring_configs (
    stop_id TEXT PRIMARY KEY NOT NULL REFERENCES selections(stop_id) ON DELETE CASCADE,
    proximity_enabled INTEGER NOT NULL DEFAULT 0,
    proximity_threshold_meters REAL NOT NULL DEFAULT 300,
    track_direction TEXT,
    track_route_id TEXT,
    next_count INTEGER NOT NULL DEFAULT 3,
    schedule_enabled INTEGER NOT NULL DEFAULT 0,
    schedule_start TEXT NOT NULL DEFAULT '07:00',
    schedule_end TEXT NOT NULL DEFAULT '09:00',
    schedule_days TEXT NOT NULL DEFAULT '[1,2,3,4,5]',
    schedule_threshold_minutes INTEGER NOT NULL DEFAULT 5
  );
`);

import { create } from 'zustand';

import { db } from '@/db/client';

export type Selection = { stopId: string; name: string; addedAt: string };

export type MonitoringConfig = {
  stopId: string;
  proximityEnabled: boolean;
  proximityThresholdMeters: number;
  trackDirection: 'N' | 'E' | 'S' | 'W' | null;
  trackRouteId: string | null;
  nextCount: number;
  scheduleEnabled: boolean;
  scheduleStart: string; // "HH:MM"
  scheduleEnd: string; // "HH:MM"
  scheduleDays: number[]; // 0 (Sun) - 6 (Sat)
  scheduleThresholdMinutes: number;
};

type ConfigRow = {
  stop_id: string;
  proximity_enabled: number;
  proximity_threshold_meters: number;
  track_direction: string | null;
  track_route_id: string | null;
  next_count: number;
  schedule_enabled: number;
  schedule_start: string;
  schedule_end: string;
  schedule_days: string;
  schedule_threshold_minutes: number;
};

function rowToConfig(row: ConfigRow): MonitoringConfig {
  return {
    stopId: row.stop_id,
    proximityEnabled: !!row.proximity_enabled,
    proximityThresholdMeters: row.proximity_threshold_meters,
    trackDirection: (row.track_direction as MonitoringConfig['trackDirection']) ?? null,
    trackRouteId: row.track_route_id,
    nextCount: row.next_count,
    scheduleEnabled: !!row.schedule_enabled,
    scheduleStart: row.schedule_start,
    scheduleEnd: row.schedule_end,
    scheduleDays: JSON.parse(row.schedule_days),
    scheduleThresholdMinutes: row.schedule_threshold_minutes,
  };
}

const DEFAULT_CONFIG: Omit<MonitoringConfig, 'stopId'> = {
  proximityEnabled: false,
  proximityThresholdMeters: 300,
  trackDirection: null,
  trackRouteId: null,
  nextCount: 3,
  scheduleEnabled: false,
  scheduleStart: '07:00',
  scheduleEnd: '09:00',
  scheduleDays: [1, 2, 3, 4, 5],
  scheduleThresholdMinutes: 5,
};

type State = {
  selections: Selection[];
  configs: Record<string, MonitoringConfig>;
  loaded: boolean;
  load: () => void;
  isSelected: (stopId: string) => boolean;
  addSelection: (stopId: string, name: string) => void;
  removeSelection: (stopId: string) => void;
  updateConfig: (stopId: string, partial: Partial<Omit<MonitoringConfig, 'stopId'>>) => void;
};

export const useSelectionsStore = create<State>((set, get) => ({
  selections: [],
  configs: {},
  loaded: false,

  load: () => {
    const selectionRows = db.getAllSync<{ stop_id: string; name: string; added_at: string }>(
      'SELECT * FROM selections ORDER BY added_at DESC'
    );
    const configRows = db.getAllSync<ConfigRow>('SELECT * FROM monitoring_configs');
    const configs: Record<string, MonitoringConfig> = {};
    for (const row of configRows) configs[row.stop_id] = rowToConfig(row);

    set({
      selections: selectionRows.map((r) => ({ stopId: r.stop_id, name: r.name, addedAt: r.added_at })),
      configs,
      loaded: true,
    });
  },

  isSelected: (stopId) => get().selections.some((s) => s.stopId === stopId),

  addSelection: (stopId, name) => {
    const addedAt = new Date().toISOString();
    db.runSync('INSERT OR IGNORE INTO selections (stop_id, name, added_at) VALUES (?, ?, ?)', [stopId, name, addedAt]);
    db.runSync('INSERT OR IGNORE INTO monitoring_configs (stop_id) VALUES (?)', [stopId]);
    get().load();
  },

  removeSelection: (stopId) => {
    db.runSync('DELETE FROM monitoring_configs WHERE stop_id = ?', [stopId]);
    db.runSync('DELETE FROM selections WHERE stop_id = ?', [stopId]);
    get().load();
  },

  updateConfig: (stopId, partial) => {
    const current = get().configs[stopId] ?? { stopId, ...DEFAULT_CONFIG };
    const next: MonitoringConfig = { ...current, ...partial };
    db.runSync(
      `UPDATE monitoring_configs SET
        proximity_enabled = ?, proximity_threshold_meters = ?, track_direction = ?, track_route_id = ?,
        next_count = ?, schedule_enabled = ?, schedule_start = ?, schedule_end = ?, schedule_days = ?,
        schedule_threshold_minutes = ?
      WHERE stop_id = ?`,
      [
        next.proximityEnabled ? 1 : 0,
        next.proximityThresholdMeters,
        next.trackDirection,
        next.trackRouteId,
        next.nextCount,
        next.scheduleEnabled ? 1 : 0,
        next.scheduleStart,
        next.scheduleEnd,
        JSON.stringify(next.scheduleDays),
        next.scheduleThresholdMinutes,
        stopId,
      ]
    );
    get().load();
  },
}));

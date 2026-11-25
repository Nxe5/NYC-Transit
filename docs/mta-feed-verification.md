# MTA Feed & OMNY Fare Rule Verification

Verified via web search/fetch on 2026-11-25. Re-check before relying on this long-term — MTA endpoints and fare rules have changed before and will again.

## 1. Subway GTFS-Realtime

**No API key required** (confirmed via MTA's own developer resources and the `nyct-gtfs` library changelog — key requirement was dropped).

Base: `https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/`

| Lines | Feed path |
|---|---|
| A, C, E, H, FS (Franklin Shuttle) | `nyct%2Fgtfs-ace` |
| B, D, F, M | `nyct%2Fgtfs-bdfm` |
| G | `nyct%2Fgtfs-g` |
| J, Z | `nyct%2Fgtfs-jz` |
| N, Q, R, W | `nyct%2Fgtfs-nqrw` |
| L | `nyct%2Fgtfs-l` |
| 1, 2, 3, 4, 5, 6, 7, S (42nd St Shuttle) | `nyct%2Fgtfs` |
| SIR (Staten Island Railway) | `nyct%2Fgtfs-si` |

Format: protobuf, `gtfs-realtime.proto` + NYCT's `nyct-subway.proto` extension (needed for assigned-train/trip-status detail — the `nyct-gtfs` npm/py libraries bundle this extension's compiled bindings, worth using rather than hand-rolling the extension).

**Action before Phase 2**: do one live `curl` against one feed path (e.g. `nyct%2Fgtfs-ace`) with the `%2F` left percent-encoded (per community notes, an unencoded slash 403s), confirm protobuf bytes come back, and capture one response as a Jest fixture.

## 2. Bus (SIRI / BusTime)

**API key IS required** — unlike subway/rail, this was not dropped. Register free at https://register.developer.obanyc.com/ (key arrives by email, ~30 min).

Endpoint: `https://bustime-classic.mta.info/api/siri/stop-monitoring.json`

Required params: `key` (your registered key), `MonitoringRef` (GTFS stop_id). Optional: `OperatorRef=MTA`, `LineRef=MTA%20NYCT_<route>` to narrow results.

Example: `https://bustime-classic.mta.info/api/siri/stop-monitoring.json?key=<KEY>&MonitoringRef=308209`

**Action before Phase 3**: register for a key under the project owner's account, store it as a Supabase Edge Function secret (`MTA_BUSTIME_KEY`), never in client code or committed files.

## 3. LIRR / Metro-North GTFS-Realtime

**No API key required.** Same base as subway:
- LIRR: `https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/lirr%2Fgtfs-lirr`
- Metro-North: `https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/mnr%2Fgtfs-mnr`

Protobuf-only (no JSON mirror, unlike some subway feeds which reportedly have an undocumented `.json` variant — don't rely on that undocumented behavior; decode protobuf server-side for all three transit types uniformly).

**Important**: the feed path's slash must stay percent-encoded as `%2F` — an unencoded `/` reportedly causes a 403 at the gateway.

## 4. OMNY Fare Rules (as of 2026-11-25, per official mta.info)

Source of truth used: `https://www.mta.info/fares/omny/fare-capping` (official MTA site; a third-party aggregator site incorrectly stated $34 — disregard, official page says $35).

| Rule | Value |
|---|---|
| Standard weekly fare cap | **$35** per rolling 7-day period (subway + local bus combined) |
| Reduced-fare weekly cap | $17.50 |
| Express bus combined cap | $67 / 7-day period |
| Cap window | Rolling — "first tap starts a new seven-day cap," resets per-card on next tap after window closes (NOT a fixed calendar week — do not assume Monday-start) |
| Free transfer condition | Same payment method (same physical card/device) for every leg |
| Free transfer window | Historically 2 hours from initial tap (per omny.info FAQ aggregation) — **not found with full confidence on the official MTA page itself; treat as needing a second confirmation pass or a direct support inquiry before hardcoding into `fare_rules`.** |
| What counts toward cap | Only paid fares. Free transfers, express bus, and group trips do NOT count toward the cap. |
| Cross-mode coverage | Subway, local/select buses, SIR, Hudson Rail Link, Roosevelt Island Tram, NICE buses, Westchester Bee-Line |

**Open item carried into Phase 5**: confirm the 2-hour transfer window directly against `https://www.mta.info` fare rules or OMNY support before inserting into `fare_rules.transfer_window_minutes` — current value is sourced from a secondary (omny.info FAQ), not the primary MTA page fetched above.

## 5. iOS Shortcuts "Transaction" trigger payload

**Not yet verified — requires a live device spike, not a desk lookup.** This is the one item in this doc not resolved by research; must be tested on the actual iPhone before `log-ride`'s expected payload shape is finalized. Carried forward as the first task of the Phase 0 device spike (see plan §0 item 5).

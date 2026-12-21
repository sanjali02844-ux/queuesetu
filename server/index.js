import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { getDb, queryAll, queryOne, runSql, seedAllData, persistDb } from './db.js';
import {
  getCentersWithState,
  getRecommendations,
  logEvent,
  processReport,
  recomputeCenterState,
  getIstNow,
} from './logic.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json());

// Ensure DB initialized before handling routes
let dbReady = null;
app.use(async (_req, _res, next) => {
  try {
    if (!dbReady) dbReady = getDb();
    await dbReady;
    next();
  } catch (err) {
    dbReady = null;
    next(err);
  }
});

// ── Health ───────────────────────────────────────────────────────────────────
app.get('/api/health', async (_req, res) => {
  const db = await getDb();
  const count = queryOne(db, 'SELECT COUNT(*) AS cnt FROM centers')?.cnt || 0;
  res.json({ ok: true, service: 'QueueSetu API', centers: count, time: new Date().toISOString() });
});

// ── Centers list ─────────────────────────────────────────────────────────────
app.get('/api/centers', async (req, res) => {
  const db = await getDb();
  const { type, lat, lng } = req.query;
  const centers = getCentersWithState(db, { type, lat, lng });
  res.json({ centers });
});

// ── Center detail ────────────────────────────────────────────────────────────
app.get('/api/centers/:id', async (req, res) => {
  const db = await getDb();
  const centerId = Number(req.params.id);
  const center = queryOne(
    db,
    `
    SELECT c.*, s.est_wait, s.status, s.confidence, s.report_count_30m, s.updated_at
    FROM centers c
    LEFT JOIN center_state s ON s.center_id = c.id
    WHERE c.id = ?
    `,
    [centerId]
  );

  if (!center) {
    return res.status(404).json({ error: 'Center not found' });
  }

  // Average hourly wait across weekdays (or current weekday) for bar chart
  const ist = getIstNow();
  let weekday = ist.getDay();
  if (weekday === 0) weekday = 1;

  const hourlyStats = queryAll(
    db,
    `
    SELECT hour, ROUND(AVG(avg_wait), 0) AS avg_wait, SUM(samples) AS samples
    FROM hourly_stats
    WHERE center_id = ?
    GROUP BY hour
    ORDER BY hour ASC
    `,
    [centerId]
  );

  const todayStats = queryAll(
    db,
    `
    SELECT weekday, hour, avg_wait, samples
    FROM hourly_stats
    WHERE center_id = ? AND weekday = ?
    ORDER BY hour ASC
    `,
    [centerId, weekday]
  );

  const bestHours = [...hourlyStats]
    .sort((a, b) => Number(a.avg_wait) - Number(b.avg_wait))
    .slice(0, 3)
    .map((h) => ({ hour: Number(h.hour), avg_wait: Number(h.avg_wait) }));

  // Top 3 faster alternatives (same type first, otherwise any open center faster than this one)
  const allSameType = getCentersWithState(db, {
    type: center.type,
    lat: center.lat,
    lng: center.lng,
  }).filter((c) => c.id !== centerId);

  const allOther = getCentersWithState(db, {
    lat: center.lat,
    lng: center.lng,
  }).filter((c) => c.id !== centerId && c.type !== center.type);

  const currentWait = Number(center.est_wait ?? 20);
  const rankAlt = (arr) =>
    arr
      .filter((c) => c.status === 'Open')
      .sort((a, b) => {
        const aScore = a.est_wait + a.travel_min;
        const bScore = b.est_wait + b.travel_min;
        return aScore - bScore;
      });

  const sameTypeFaster = rankAlt(allSameType).filter((c) => c.est_wait <= currentWait || allSameType.length <= 3);
  let alternatives = [...sameTypeFaster];
  if (alternatives.length < 3) {
    const fill = rankAlt(allOther).filter((c) => !alternatives.some((x) => x.id === c.id));
    alternatives = [...alternatives, ...fill].slice(0, 3);
  } else {
    alternatives = alternatives.slice(0, 3);
  }

  res.json({
    center: {
      ...center,
      est_wait: Number(center.est_wait ?? 15),
      status: center.status || 'Open',
      confidence: Number(center.confidence ?? 0.5),
      report_count_30m: Number(center.report_count_30m ?? 0),
      updated_at: center.updated_at || new Date().toISOString(),
    },
    hourly_stats: hourlyStats.map((h) => ({
      hour: Number(h.hour),
      avg_wait: Number(h.avg_wait),
      samples: Number(h.samples),
    })),
    today_stats: todayStats,
    best_hours: bestHours,
    alternatives,
  });
});

// ── Submit report ────────────────────────────────────────────────────────────
app.post('/api/reports', async (req, res) => {
  const db = await getDb();
  const {
    center_id,
    centerId,
    device_fingerprint,
    deviceId,
    wait_minutes,
    waitMinutes,
    status,
    lat,
    lng,
    demo_gps_override,
    demoOverride,
    source,
  } = req.body || {};

  const result = processReport(db, {
    center_id: center_id ?? centerId,
    device_fingerprint: device_fingerprint ?? deviceId ?? req.headers['x-device-id'] ?? 'web-user',
    wait_minutes: wait_minutes ?? waitMinutes,
    status: status ?? 'Open',
    lat,
    lng,
    source: source === 'simulator' ? 'simulator' : 'web',
    bypass_geofence: Boolean(demo_gps_override || demoOverride || source === 'simulator'),
    bypass_rate_limit: Boolean(demo_gps_override || demoOverride || source === 'simulator'),
  });

  if (!result.ok) {
    return res.status(result.httpStatus).json({
      error: result.error,
      reason: result.reason,
      distance_m: result.distance_m,
      trust_score: result.trust_score,
    });
  }

  return res.status(result.httpStatus).json({
    ok: true,
    shadow_ignored: result.shadow_ignored,
    is_flagged: result.is_flagged,
    trust_weight: result.trust_weight,
    trust_score: result.trust_score,
    reason: result.reason,
    distance_m: result.distance_m,
    state: result.state,
  });
});

// ── Recommend ("Where Should I Go?") ─────────────────────────────────────────
app.get('/api/recommend', async (req, res) => {
  const db = await getDb();
  const { lat, lng, type } = req.query;
  const recommendations = getRecommendations(db, { lat, lng, type });
  res.json({
    recommendations,
    origin: {
      lat: lat ? Number(lat) : 30.51,
      lng: lng ? Number(lng) : 76.65,
    },
    type: type || 'all',
  });
});

// ── Simulator endpoints ──────────────────────────────────────────────────────
app.post('/api/sim/rush', async (req, res) => {
  const db = await getDb();
  const centerId = Number(req.body?.center_id ?? req.body?.centerId);
  const center = queryOne(db, 'SELECT * FROM centers WHERE id = ?', [centerId]);
  if (!center) return res.status(404).json({ error: 'Select a valid center first.' });

  const waits = [58, 66, 74, 82, 69];
  const ts = Date.now();
  for (let i = 0; i < waits.length; i++) {
    processReport(db, {
      center_id: centerId,
      device_fingerprint: `sim-rush-${ts}-${i}`,
      wait_minutes: waits[i],
      status: 'Open',
      lat: center.lat + 0.0002 * (i - 2),
      lng: center.lng + 0.0001 * (i - 2),
      source: 'simulator',
      bypass_geofence: true,
      bypass_rate_limit: true,
    });
  }

  const state = recomputeCenterState(db, centerId);
  logEvent(db, 'sim_rush', centerId, {
    summary: `Rush hour at ${center.name}: 5 high-wait reports (58–82 min) pushed live wait to ${state.est_wait} min`,
    est_wait: state.est_wait,
    reports_added: 5,
  });
  persistDb();
  res.json({ ok: true, state, message: `Rush hour simulated: est wait now ${state.est_wait} min.` });
});

app.post('/api/sim/down', async (req, res) => {
  const db = await getDb();
  const centerId = Number(req.body?.center_id ?? req.body?.centerId);
  const center = queryOne(db, 'SELECT * FROM centers WHERE id = ?', [centerId]);
  if (!center) return res.status(404).json({ error: 'Select a valid center first.' });

  processReport(db, {
    center_id: centerId,
    device_fingerprint: `sim-down-${Date.now()}`,
    wait_minutes: 90,
    status: 'Server Down',
    lat: center.lat,
    lng: center.lng,
    source: 'simulator',
    bypass_geofence: true,
    bypass_rate_limit: true,
  });

  runSql(
    db,
    'UPDATE center_state SET status = ?, updated_at = ? WHERE center_id = ?',
    ['Server Down', new Date().toISOString(), centerId]
  );
  const state = queryOne(db, 'SELECT * FROM center_state WHERE center_id = ?', [centerId]);
  logEvent(db, 'sim_down', centerId, {
    summary: `Server Down reported at ${center.name} (recommend penalty +60 min active)`,
    status: 'Server Down',
  });
  persistDb();
  res.json({ ok: true, state, message: `${center.name} marked Server Down.` });
});

app.post('/api/sim/lunch', async (req, res) => {
  const db = await getDb();
  const centerId = Number(req.body?.center_id ?? req.body?.centerId);
  const center = queryOne(db, 'SELECT * FROM centers WHERE id = ?', [centerId]);
  if (!center) return res.status(404).json({ error: 'Select a valid center first.' });

  processReport(db, {
    center_id: centerId,
    device_fingerprint: `sim-lunch-${Date.now()}`,
    wait_minutes: 30,
    status: 'Lunch Break',
    lat: center.lat,
    lng: center.lng,
    source: 'simulator',
    bypass_geofence: true,
    bypass_rate_limit: true,
  });

  runSql(
    db,
    'UPDATE center_state SET status = ?, updated_at = ? WHERE center_id = ?',
    ['Lunch Break', new Date().toISOString(), centerId]
  );
  const state = queryOne(db, 'SELECT * FROM center_state WHERE center_id = ?', [centerId]);
  logEvent(db, 'sim_lunch', centerId, {
    summary: `Lunch Break reported at ${center.name} (recommend penalty +30 min active)`,
    status: 'Lunch Break',
  });
  persistDb();
  res.json({ ok: true, state, message: `${center.name} marked on Lunch Break.` });
});

app.post('/api/sim/spam', async (req, res) => {
  const db = await getDb();
  const centerId = Number(req.body?.center_id ?? req.body?.centerId);
  const center = queryOne(db, 'SELECT * FROM centers WHERE id = ?', [centerId]);
  if (!center) return res.status(404).json({ error: 'Select a valid center first.' });

  const stateBefore = queryOne(db, 'SELECT * FROM center_state WHERE center_id = ?', [centerId]);
  const spamDeviceFp = `spam-bot-${centerId}`;

  // Reset this spam device fresh so the burst consistently shows trust dropping from 1.0 -> 0.1
  runSql(db, 'DELETE FROM devices WHERE fingerprint = ?', [spamDeviceFp]);

  let rejectedFar = 0;
  let flaggedOutliers = 0;
  let shadowIgnored = 0;

  // 50 fake reports from ONE device demonstrating all 3 anti-spam defenses:
  // 0..3 far-away geofence rejections, 4..6 extreme outlier flags, 7..29 far-away rejections, 30..49 shadow-ignored
  for (let i = 0; i < 50; i++) {
    const isFar = i < 4 || (i >= 7 && i < 30);
    const offsetDeg = isFar ? 0.025 + (i % 8) * 0.012 : 0.0002;
    const waitVal = isFar ? 200 : 185 + (i % 5) * 10;

    const r = processReport(db, {
      center_id: centerId,
      device_fingerprint: spamDeviceFp,
      wait_minutes: waitVal,
      status: 'Open',
      lat: center.lat + offsetDeg,
      lng: center.lng + offsetDeg * 0.8,
      source: 'spam',
      bypass_geofence: false,
      bypass_rate_limit: true,
      log_rejection: true,
    });

    if (!r.ok) {
      rejectedFar++;
    } else if (r.shadow_ignored) {
      shadowIgnored++;
    } else if (r.is_flagged) {
      flaggedOutliers++;
    }
  }

  const spamDev = queryOne(db, 'SELECT * FROM devices WHERE fingerprint = ?', [spamDeviceFp]);
  const stateAfter = queryOne(db, 'SELECT * FROM center_state WHERE center_id = ?', [centerId]);
  const totalBlocked = rejectedFar + flaggedOutliers + shadowIgnored;

  logEvent(db, 'sim_spam', centerId, {
    summary: `Spam burst at ${center.name}: ${totalBlocked}/50 neutralized (${rejectedFar} geofence-rejected, ${flaggedOutliers} outlier-flagged, ${shadowIgnored} shadow-ignored). Device trust dropped to ${Number(spamDev?.trust_score ?? 0.1).toFixed(2)}. Wait: ${stateBefore?.est_wait} → ${stateAfter?.est_wait} min.`,
    rejected: rejectedFar,
    flagged: flaggedOutliers,
    shadow_ignored: shadowIgnored,
    final_trust: Number(spamDev?.trust_score ?? 0.1),
  });
  persistDb();

  res.json({
    ok: true,
    rejected: rejectedFar,
    flagged: flaggedOutliers,
    shadow_ignored: shadowIgnored,
    final_trust: Number(spamDev?.trust_score ?? 0.1),
    state_before: stateBefore,
    state_after: stateAfter,
    message: `Blocked 50 spam reports! Trust dropped to ${Number(spamDev?.trust_score ?? 0.1).toFixed(2)}.`,
  });
});

app.post('/api/sim/reset', async (_req, res) => {
  const db = await getDb();
  seedAllData(db, { reset: true });
  logEvent(db, 'sim_reset', null, {
    summary: 'Demo data restored to seed state (12 sample centers, 4 weeks hourly stats).',
  });
  persistDb();
  res.json({ ok: true, message: 'Demo data reset to seed state.' });
});

app.get('/api/sim/events', async (_req, res) => {
  const db = await getDb();
  const rows = queryAll(
    db,
    `
    SELECT e.*, c.name AS center_name
    FROM sim_events e
    LEFT JOIN centers c ON c.id = e.center_id
    ORDER BY e.id DESC
    LIMIT 100
    `
  );

  const events = rows.map((row) => {
    let parsed = {};
    try {
      parsed = row.payload ? JSON.parse(row.payload) : {};
    } catch {
      parsed = { summary: row.payload };
    }
    return {
      id: row.id,
      type: row.type,
      center_id: row.center_id,
      center_name: row.center_name || null,
      payload: parsed,
      created_at: row.created_at,
    };
  });

  res.json({ events });
});

// Optional production static serving (local `npm run build && npm start`; Vercel serves dist/ via CDN)
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const distDir = path.join(__dirname, '..', 'dist');
if (!isServerless && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API route not found' });
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Error handler
app.use((err, _req, res, _next) => {
  console.error('[api error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// Start standalone HTTP server only when executed directly (not when imported by Vercel Serverless Function)
const isDirectRun =
  !isServerless &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  getDb().then(() => {
    app.listen(PORT, () => {
      console.log(`QueueSetu API running at http://localhost:${PORT}`);
    });
  });
}

export default app;

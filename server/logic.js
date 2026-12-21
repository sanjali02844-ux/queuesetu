import { queryAll, queryOne, runSql, persistDb } from './db.js';

const EARTH_RADIUS_M = 6371000;

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  return haversineMeters(lat1, lng1, lat2, lng2) / 1000;
}

export function normalizeStatus(raw) {
  if (!raw) return 'Open';
  const s = String(raw).trim().toLowerCase();
  if (s === 'open') return 'Open';
  if (s === 'lunch' || s === 'lunch break' || s === 'lunch_break') return 'Lunch Break';
  if (s === 'down' || s === 'server down' || s === 'server_down') return 'Server Down';
  if (s === 'closed' || s === 'close') return 'Closed';
  return 'Open';
}

export function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function getIstNow() {
  // IST is UTC + 5:30
  const now = new Date();
  const istMs = now.getTime() + (now.getTimezoneOffset() + 330) * 60 * 1000;
  return new Date(istMs);
}

export function getHourlyBaseline(db, centerId) {
  const ist = getIstNow();
  let weekday = ist.getDay(); // 0=Sun..6=Sat
  if (weekday === 0) weekday = 6; // Fallback to Saturday baseline on Sunday
  const hour = Math.min(17, Math.max(8, ist.getHours()));

  const row = queryOne(
    db,
    'SELECT avg_wait FROM hourly_stats WHERE center_id = ? AND weekday = ? AND hour = ?',
    [centerId, weekday, hour]
  );
  if (row) return Number(row.avg_wait);

  const avgRow = queryOne(db, 'SELECT AVG(avg_wait) AS avg_wait FROM hourly_stats WHERE center_id = ?', [
    centerId,
  ]);
  return avgRow?.avg_wait ? Math.round(Number(avgRow.avg_wait)) : 20;
}

export function parseTimeToMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function isLunchWithin20Min(center) {
  const ist = getIstNow();
  const nowMin = ist.getHours() * 60 + ist.getMinutes();
  const lunchStart = parseTimeToMinutes(center.lunch_start);
  const lunchEnd = parseTimeToMinutes(center.lunch_end);
  if (nowMin >= lunchStart && nowMin < lunchEnd) return true;
  const diff = lunchStart - nowMin;
  return diff >= 0 && diff <= 20;
}

export function logEvent(db, type, centerId, payloadObj) {
  const payload = typeof payloadObj === 'string' ? payloadObj : JSON.stringify(payloadObj);
  runSql(
    db,
    'INSERT INTO sim_events (type, center_id, payload, created_at) VALUES (?, ?, ?, ?)',
    [type, centerId ?? null, payload, new Date().toISOString()]
  );
}

export function recomputeCenterState(db, centerId) {
  const now = Date.now();
  const cutoff45 = new Date(now - 45 * 60 * 1000).toISOString();
  const cutoff30 = new Date(now - 30 * 60 * 1000).toISOString();

  const recentReports = queryAll(
    db,
    `
    SELECT r.*, d.trust_score AS device_trust
    FROM reports r
    JOIN devices d ON d.id = r.device_id
    WHERE r.center_id = ?
      AND r.created_at >= ?
      AND r.trust_weight > 0
      AND d.trust_score >= 0.3
    ORDER BY r.created_at DESC
    `,
    [centerId, cutoff45]
  );

  const count30mRow = queryOne(
    db,
    `
    SELECT COUNT(*) AS cnt
    FROM reports r
    JOIN devices d ON d.id = r.device_id
    WHERE r.center_id = ?
      AND r.created_at >= ?
      AND r.trust_weight > 0
      AND r.is_flagged = 0
      AND d.trust_score >= 0.3
    `,
    [centerId, cutoff30]
  );
  const reportCount30m = Number(count30mRow?.cnt || 0);

  const baseline = getHourlyBaseline(db, centerId);
  let weightedSum = 0;
  let totalWeight = 0;
  let latestNonFlaggedStatus = null;
  let latestTimestamp = null;

  for (const r of recentReports) {
    const ageMin = Math.max(0, (now - new Date(r.created_at).getTime()) / 60000);
    const decay = Math.pow(0.5, ageMin / 15);
    const w = Number(r.trust_weight) * decay;
    weightedSum += Number(r.wait_minutes) * w;
    totalWeight += w;

    if (!latestNonFlaggedStatus && Number(r.is_flagged) === 0) {
      latestNonFlaggedStatus = r.status;
      latestTimestamp = r.created_at;
    }
  }

  let estWait = baseline;
  const liveCount = recentReports.filter((r) => Number(r.is_flagged) === 0).length;

  if (totalWeight > 0) {
    const liveAvg = weightedSum / totalWeight;
    if (liveCount >= 3) {
      estWait = liveAvg;
    } else if (liveCount === 2) {
      estWait = liveAvg * 0.65 + baseline * 0.35;
    } else if (liveCount === 1) {
      estWait = liveAvg * 0.4 + baseline * 0.6;
    } else {
      estWait = liveAvg * 0.2 + baseline * 0.8;
    }
  }

  estWait = Math.round(Math.max(0, Math.min(240, estWait)));

  const currentState = queryOne(db, 'SELECT * FROM center_state WHERE center_id = ?', [centerId]);
  const status = latestNonFlaggedStatus || currentState?.status || 'Open';
  const updatedAt = latestTimestamp || new Date().toISOString();

  let confidence = 0.28;
  if (liveCount === 1) confidence = 0.5;
  else if (liveCount === 2) confidence = 0.68;
  else if (liveCount === 3) confidence = 0.8;
  else if (liveCount === 4) confidence = 0.88;
  else if (liveCount >= 5) confidence = 0.94;

  runSql(
    db,
    `
    INSERT INTO center_state (center_id, est_wait, status, confidence, report_count_30m, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(center_id) DO UPDATE SET
      est_wait = excluded.est_wait,
      status = excluded.status,
      confidence = excluded.confidence,
      report_count_30m = excluded.report_count_30m,
      updated_at = excluded.updated_at
    `,
    [centerId, estWait, status, Number(confidence.toFixed(2)), reportCount30m, updatedAt]
  );

  return {
    center_id: centerId,
    est_wait: estWait,
    status,
    confidence: Number(confidence.toFixed(2)),
    report_count_30m: reportCount30m,
    updated_at: updatedAt,
  };
}

export function getOrCreateDevice(db, fingerprint, telegramId = null) {
  const cleanFp = String(fingerprint || 'anonymous-web').slice(0, 120);
  let device = queryOne(db, 'SELECT * FROM devices WHERE fingerprint = ?', [cleanFp]);
  if (!device) {
    runSql(
      db,
      'INSERT INTO devices (fingerprint, telegram_id, trust_score, report_count, flagged_count, created_at) VALUES (?, ?, 1.0, 0, 0, ?)',
      [cleanFp, telegramId, new Date().toISOString()]
    );
    device = queryOne(db, 'SELECT * FROM devices WHERE fingerprint = ?', [cleanFp]);
  }
  return device;
}

export function formatDistanceLabel(meters) {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

export function processReport(
  db,
  {
    center_id,
    device_fingerprint,
    wait_minutes,
    status,
    lat,
    lng,
    source = 'web',
    bypass_geofence = false,
    bypass_rate_limit = false,
    log_rejection = true,
  }
) {
  const centerId = Number(center_id);
  const center = queryOne(db, 'SELECT * FROM centers WHERE id = ?', [centerId]);
  if (!center) {
    return { ok: false, httpStatus: 404, error: 'Center not found', reason: 'Center not found' };
  }

  const waitNum = Number(wait_minutes);
  if (Number.isNaN(waitNum) || waitNum < 0 || waitNum > 240) {
    return {
      ok: false,
      httpStatus: 400,
      error: 'wait_minutes must be between 0 and 240',
      reason: `Rejected: invalid wait time (${wait_minutes})`,
    };
  }

  const cleanStatus = normalizeStatus(status);
  const device = getOrCreateDevice(db, device_fingerprint);
  const trustBefore = Number(device.trust_score ?? 1.0);

  const hasCoords = lat !== undefined && lng !== undefined && lat !== null && lng !== null && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng));
  const reportLat = hasCoords ? Number(lat) : center.lat;
  const reportLng = hasCoords ? Number(lng) : center.lng;
  const distanceM = hasCoords ? haversineMeters(reportLat, reportLng, center.lat, center.lng) : 0;

  // 1) Geofence check (>300m reject unless bypass)
  if (!bypass_geofence) {
    if (!hasCoords) {
      const reason = 'Rejected: location required (must be within 300m)';
      if (log_rejection) {
        logEvent(db, 'report_rejected', centerId, {
          reason,
          device: device.fingerprint,
          trust_score: trustBefore,
        });
        persistDb();
      }
      return { ok: false, httpStatus: 400, error: reason, reason };
    }
    if (distanceM > 300) {
      const distLabel = formatDistanceLabel(distanceM);
      const reason = `Rejected: ${distLabel} from center`;
      const newTrust = Number(Math.max(0.1, trustBefore - (source === 'spam' ? 0.08 : 0.05)).toFixed(2));
      runSql(
        db,
        'UPDATE devices SET trust_score = ?, flagged_count = flagged_count + 1 WHERE id = ?',
        [newTrust, device.id]
      );
      if (log_rejection) {
        logEvent(db, 'report_rejected', centerId, {
          reason: `${reason} (trust dropped ${trustBefore.toFixed(2)} → ${newTrust.toFixed(2)})`,
          distance_m: Math.round(distanceM),
          device: device.fingerprint,
          trust_score: newTrust,
        });
        persistDb();
      }
      return {
        ok: false,
        httpStatus: 400,
        error: `You must be within 300m of this center (currently ${distLabel} away).`,
        reason,
        distance_m: Math.round(distanceM),
        trust_score: newTrust,
      };
    }
  }

  // 2) Rate limit: 1 report per device per center per 10 min
  if (!bypass_rate_limit) {
    const cutoff10 = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const recent = queryOne(
      db,
      `
      SELECT id, created_at FROM reports
      WHERE center_id = ? AND device_id = ? AND created_at >= ? AND source != 'seed'
      ORDER BY created_at DESC LIMIT 1
      `,
      [centerId, device.id, cutoff10]
    );
    if (recent) {
      const minsLeft = Math.max(
        1,
        Math.ceil(10 - (Date.now() - new Date(recent.created_at).getTime()) / 60000)
      );
      const reason = `Rejected: rate limit (1 report per 10 min, wait ${minsLeft}m)`;
      if (log_rejection) {
        logEvent(db, 'report_rejected', centerId, {
          reason,
          device: device.fingerprint,
        });
        persistDb();
      }
      return {
        ok: false,
        httpStatus: 429,
        error: `Already reported recently. Try again in ${minsLeft} min.`,
        reason,
      };
    }
  }

  // 3) Shadow-ignore devices with trust < 0.3
  if (trustBefore < 0.3) {
    runSql(
      db,
      `INSERT INTO reports (center_id, device_id, wait_minutes, status, lat, lng, distance_m, trust_weight, is_flagged, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`,
      [
        centerId,
        device.id,
        waitNum,
        cleanStatus,
        reportLat,
        reportLng,
        Math.round(distanceM),
        source,
        new Date().toISOString(),
      ]
    );
    runSql(
      db,
      'UPDATE devices SET report_count = report_count + 1, flagged_count = flagged_count + 1 WHERE id = ?',
      [device.id]
    );
    const reason = `Shadow-ignored: low device trust (${trustBefore.toFixed(2)} < 0.30)`;
    logEvent(db, 'report_shadow_ignored', centerId, {
      reason,
      wait_minutes: waitNum,
      device: device.fingerprint,
      trust_score: trustBefore,
    });
    const state = queryOne(db, 'SELECT * FROM center_state WHERE center_id = ?', [centerId]);
    persistDb();
    return {
      ok: true,
      httpStatus: 201,
      shadow_ignored: true,
      is_flagged: true,
      trust_score: trustBefore,
      reason,
      state,
    };
  }

  // 4) Outlier detection (> 2x median of last 30m when >= 3 reports)
  const cutoff30 = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  let recentValid = queryAll(
    db,
    `
    SELECT wait_minutes FROM reports
    WHERE center_id = ? AND created_at >= ? AND is_flagged = 0 AND trust_weight > 0
    `,
    [centerId, cutoff30]
  );

  // If fewer than 3 valid reports in last 30m, fall back to current center_state baseline for spam tests
  const fallbackState = queryOne(db, 'SELECT est_wait FROM center_state WHERE center_id = ?', [centerId]);
  const hasMedianPool = recentValid.length >= 3 || (source === 'spam' && fallbackState);

  let isFlagged = false;
  let trustWeight = Math.min(2.0, Math.max(0.1, trustBefore));
  let newTrust = trustBefore;
  let flagReason = null;

  if (hasMedianPool && source !== 'simulator') {
    const med =
      recentValid.length >= 3
        ? median(recentValid.map((r) => Number(r.wait_minutes)))
        : Number(fallbackState?.est_wait ?? 15);
    if (waitNum > 2 * Math.max(med, 5)) {
      isFlagged = true;
      trustWeight = 0.1;
      newTrust = Number(Math.max(0.1, trustBefore - 0.15).toFixed(2));
      flagReason = `Flagged outlier: ${waitNum} min (>2× median ${Math.round(med)} min), trust dropped ${trustBefore.toFixed(2)} → ${newTrust.toFixed(2)}`;
    }
  }

  if (!isFlagged && source !== 'spam') {
    newTrust = Number(Math.min(2.0, Math.max(0.1, trustBefore + 0.05)).toFixed(2));
  }

  runSql(
    db,
    `INSERT INTO reports (center_id, device_id, wait_minutes, status, lat, lng, distance_m, trust_weight, is_flagged, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      centerId,
      device.id,
      waitNum,
      cleanStatus,
      reportLat,
      reportLng,
      Math.round(distanceM),
      Number(trustWeight.toFixed(2)),
      isFlagged ? 1 : 0,
      source,
      new Date().toISOString(),
    ]
  );

  runSql(
    db,
    'UPDATE devices SET trust_score = ?, report_count = report_count + 1, flagged_count = flagged_count + ? WHERE id = ?',
    [newTrust, isFlagged ? 1 : 0, device.id]
  );

  if (isFlagged && flagReason) {
    logEvent(db, 'report_flagged', centerId, {
      reason: flagReason,
      wait_minutes: waitNum,
      device: device.fingerprint,
      trust_score: newTrust,
    });
  }

  const state = recomputeCenterState(db, centerId);
  persistDb();

  return {
    ok: true,
    httpStatus: 201,
    shadow_ignored: false,
    is_flagged: isFlagged,
    trust_weight: Number(trustWeight.toFixed(2)),
    trust_score: newTrust,
    reason: flagReason,
    distance_m: Math.round(distanceM),
    state,
  };
}

export function getCentersWithState(db, { type, lat, lng } = {}) {
  const hasLoc =
    lat !== undefined && lng !== undefined && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng));
  const userLat = hasLoc ? Number(lat) : 30.51;
  const userLng = hasLoc ? Number(lng) : 76.65;

  const normalizedType = type && String(type).toLowerCase() !== 'all' ? String(type).toLowerCase() : null;
  const rows = normalizedType
    ? queryAll(
        db,
        `
        SELECT c.*, s.est_wait, s.status, s.confidence, s.report_count_30m, s.updated_at
        FROM centers c
        LEFT JOIN center_state s ON s.center_id = c.id
        WHERE LOWER(c.type) = ?
        `,
        [normalizedType]
      )
    : queryAll(
        db,
        `
        SELECT c.*, s.est_wait, s.status, s.confidence, s.report_count_30m, s.updated_at
        FROM centers c
        LEFT JOIN center_state s ON s.center_id = c.id
        `
      );

  const enriched = rows.map((r) => {
    const distance_m = Math.round(haversineMeters(userLat, userLng, r.lat, r.lng));
    const distance_km = Number((distance_m / 1000).toFixed(2));
    return {
      ...r,
      est_wait: Number(r.est_wait ?? 15),
      status: r.status || 'Open',
      confidence: Number(r.confidence ?? 0.5),
      report_count_30m: Number(r.report_count_30m ?? 0),
      updated_at: r.updated_at || new Date().toISOString(),
      distance_m,
      distance_km,
      travel_min: Math.max(1, Math.round((distance_km / 25) * 60)),
    };
  });

  enriched.sort((a, b) => a.distance_m - b.distance_m);
  return enriched;
}

export function getRecommendations(db, { lat, lng, type } = {}) {
  const centers = getCentersWithState(db, { type, lat, lng });

  const scored = centers.map((c) => {
    const travel_min = Math.round(((c.distance_km / 25) * 60) * 10) / 10;
    const isDown = c.status === 'Server Down' || c.status === 'Closed';
    const isLunch = c.status === 'Lunch Break' || isLunchWithin20Min(c);
    const server_down_penalty = isDown ? 60 : 0;
    const lunch_penalty = isLunch ? 30 : 0;
    const score = Math.round((c.est_wait + travel_min + server_down_penalty + lunch_penalty) * 10) / 10;

    const reasons = [];
    if (c.est_wait < 15) reasons.push(`Short ${c.est_wait} min wait`);
    else if (c.est_wait <= 35) reasons.push(`Moderate ${c.est_wait} min wait`);
    else reasons.push(`Longer ${c.est_wait} min wait`);

    reasons.push(`${Math.round(travel_min)} min drive (${c.distance_km.toFixed(1)} km)`);

    if (c.status === 'Server Down') reasons.push('Server Down (+60 penalty)');
    else if (c.status === 'Closed') reasons.push('Closed (+60 penalty)');
    else if (c.status === 'Lunch Break') reasons.push('On Lunch Break (+30 penalty)');
    else if (lunch_penalty > 0) reasons.push('Lunch starts within 20m (+30 penalty)');
    else reasons.push('Counter open');

    return {
      ...c,
      travel_min: Math.round(travel_min),
      server_down_penalty,
      lunch_penalty,
      score: Math.round(score),
      reason: reasons.join(' · '),
    };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, 3);
}

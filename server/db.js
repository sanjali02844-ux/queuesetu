import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import initSqlJs from 'sql.js';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS ? '/tmp' : path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'queuesetu.sqlite');

function loadSqlWasmBinary() {
  const candidates = [
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
  ];
  try {
    candidates.push(require.resolve('sql.js/dist/sql-wasm.wasm'));
  } catch {
    // ignore if package exports/tracing hide resolve path
  }
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate);
      }
    } catch {
      // try next candidate
    }
  }
  return undefined;
}

export const SEED_CENTERS = [
  {
    id: 1,
    name: 'Aadhaar Seva Kendra, Rajpura',
    type: 'aadhaar',
    address: 'Mini Secretariat Complex, Rajpura, Punjab',
    lat: 30.4850,
    lng: 76.5930,
    open_time: '09:30',
    close_time: '17:00',
    lunch_start: '13:30',
    lunch_end: '14:00',
    avg_service_min: 8,
    seed_wait: 12,
    seed_status: 'Open',
  },
  {
    id: 2,
    name: 'Tehsil Office, Rajpura',
    type: 'tehsil',
    address: 'Patiala Road, Rajpura, Punjab',
    lat: 30.4795,
    lng: 76.5945,
    open_time: '09:30',
    close_time: '17:00',
    lunch_start: '13:30',
    lunch_end: '14:00',
    avg_service_min: 15,
    seed_wait: 34,
    seed_status: 'Open',
  },
  {
    id: 3,
    name: 'Civil Hospital OPD, Rajpura',
    type: 'hospital',
    address: 'Hospital Road, Rajpura, Punjab',
    lat: 30.4800,
    lng: 76.5960,
    open_time: '08:30',
    close_time: '16:30',
    lunch_start: '13:00',
    lunch_end: '13:30',
    avg_service_min: 6,
    seed_wait: 22,
    seed_status: 'Open',
  },
  {
    id: 4,
    name: 'SBI Main Branch, Rajpura',
    type: 'bank',
    address: 'Dalima Vihar, Rajpura, Punjab',
    lat: 30.4830,
    lng: 76.5920,
    open_time: '10:00',
    close_time: '16:00',
    lunch_start: '13:30',
    lunch_end: '14:00',
    avg_service_min: 7,
    seed_wait: 11,
    seed_status: 'Open',
  },
  {
    id: 5,
    name: 'Sub-Registrar Office, Rajpura',
    type: 'tehsil',
    address: 'Near Bus Stand, Rajpura, Punjab',
    lat: 30.4810,
    lng: 76.5900,
    open_time: '09:30',
    close_time: '17:00',
    lunch_start: '13:30',
    lunch_end: '14:00',
    avg_service_min: 15,
    seed_wait: 48,
    seed_status: 'Open',
  },
  {
    id: 6,
    name: 'PNB Branch, Banur Rd near Chitkara University',
    type: 'bank',
    address: 'NH-64, Banur Road, near Chitkara University',
    lat: 30.5120,
    lng: 76.6500,
    open_time: '10:00',
    close_time: '16:00',
    lunch_start: '13:30',
    lunch_end: '14:00',
    avg_service_min: 7,
    seed_wait: 9,
    seed_status: 'Open',
  },
  {
    id: 7,
    name: 'CHC OPD, Banur',
    type: 'hospital',
    address: 'Community Health Centre, Banur, Punjab',
    lat: 30.5700,
    lng: 76.7170,
    open_time: '08:30',
    close_time: '16:30',
    lunch_start: '13:00',
    lunch_end: '13:30',
    avg_service_min: 6,
    seed_wait: 18,
    seed_status: 'Open',
  },
  {
    id: 8,
    name: 'Tehsil Office, Banur',
    type: 'tehsil',
    address: 'Tehsil Complex, Banur, SAS Nagar',
    lat: 30.5710,
    lng: 76.7180,
    open_time: '09:30',
    close_time: '17:00',
    lunch_start: '13:30',
    lunch_end: '14:00',
    avg_service_min: 15,
    seed_wait: 28,
    seed_status: 'Server Down',
  },
  {
    id: 9,
    name: 'Aadhaar Kendra, Sector 17, Chandigarh',
    type: 'aadhaar',
    address: 'Sector 17-E, Chandigarh',
    lat: 30.7410,
    lng: 76.7830,
    open_time: '09:30',
    close_time: '17:00',
    lunch_start: '13:30',
    lunch_end: '14:00',
    avg_service_min: 8,
    seed_wait: 24,
    seed_status: 'Open',
  },
  {
    id: 10,
    name: 'RLA/RTO Office, Chandigarh',
    type: 'rto',
    address: 'Sector 17-D, Chandigarh',
    lat: 30.7390,
    lng: 76.7810,
    open_time: '09:30',
    close_time: '17:00',
    lunch_start: '13:30',
    lunch_end: '14:00',
    avg_service_min: 12,
    seed_wait: 56,
    seed_status: 'Open',
  },
  {
    id: 11,
    name: 'GMCH-32 OPD, Chandigarh',
    type: 'hospital',
    address: 'Sector 32, Chandigarh',
    lat: 30.7140,
    lng: 76.7690,
    open_time: '08:30',
    close_time: '16:30',
    lunch_start: '13:00',
    lunch_end: '13:30',
    avg_service_min: 6,
    seed_wait: 39,
    seed_status: 'Open',
  },
  {
    id: 12,
    name: 'PGIMER OPD, Chandigarh',
    type: 'hospital',
    address: 'Sector 12, Chandigarh',
    lat: 30.7640,
    lng: 76.7750,
    open_time: '08:00',
    close_time: '16:00',
    lunch_start: '13:00',
    lunch_end: '13:30',
    avg_service_min: 6,
    seed_wait: 68,
    seed_status: 'Open',
  },
];

let dbInstance = null;
let persistEnabled = true;

function createSchema(db) {
  db.run(`
    CREATE TABLE IF NOT EXISTS centers (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      open_time TEXT NOT NULL,
      close_time TEXT NOT NULL,
      lunch_start TEXT NOT NULL,
      lunch_end TEXT NOT NULL,
      avg_service_min REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fingerprint TEXT UNIQUE NOT NULL,
      telegram_id TEXT,
      trust_score REAL DEFAULT 1.0,
      report_count INTEGER DEFAULT 0,
      flagged_count INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      center_id INTEGER NOT NULL,
      device_id INTEGER NOT NULL,
      wait_minutes REAL NOT NULL,
      status TEXT NOT NULL,
      lat REAL,
      lng REAL,
      distance_m REAL,
      trust_weight REAL NOT NULL,
      is_flagged INTEGER DEFAULT 0,
      source TEXT DEFAULT 'web',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS center_state (
      center_id INTEGER PRIMARY KEY,
      est_wait REAL NOT NULL,
      status TEXT NOT NULL,
      confidence REAL NOT NULL,
      report_count_30m INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hourly_stats (
      center_id INTEGER NOT NULL,
      weekday INTEGER NOT NULL,
      hour INTEGER NOT NULL,
      avg_wait REAL NOT NULL,
      samples INTEGER NOT NULL,
      PRIMARY KEY (center_id, weekday, hour)
    );

    CREATE TABLE IF NOT EXISTS sim_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      center_id INTEGER,
      payload TEXT,
      created_at TEXT NOT NULL
    );
  `);
}

function deterministicJitter(centerId, weekday, hour) {
  const x = Math.sin(centerId * 127.1 + weekday * 311.7 + hour * 74.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1; // -1..1
}

function hourMultiplier(hour) {
  // Lowest at opening, peaks 10-12 & 14-16, dips at lunch (13) and near closing (17)
  const curve = {
    8: 0.45,
    9: 0.55,
    10: 1.25,
    11: 1.45,
    12: 1.35,
    13: 0.85,
    14: 1.30,
    15: 1.42,
    16: 1.18,
    17: 0.72,
  };
  return curve[hour] ?? 0.9;
}

function weekdayMultiplier(weekday) {
  // 1=Mon ... 6=Sat (higher Mon, lower Sat)
  const map = {
    1: 1.22,
    2: 1.05,
    3: 1.0,
    4: 0.98,
    5: 1.08,
    6: 0.78,
  };
  return map[weekday] ?? 1.0;
}

export function seedAllData(db, { reset = false } = {}) {
  if (reset) {
    db.run('DELETE FROM sim_events;');
    db.run('DELETE FROM reports;');
    db.run('DELETE FROM devices;');
    db.run('DELETE FROM center_state;');
    db.run('DELETE FROM hourly_stats;');
    db.run('DELETE FROM centers;');
  }

  const centerCount = queryOne(db, 'SELECT COUNT(*) AS cnt FROM centers')?.cnt || 0;
  if (centerCount > 0 && !reset) {
    return;
  }

  const now = Date.now();
  const isoAt = (minsAgo) => new Date(now - minsAgo * 60 * 1000).toISOString();

  // Insert 12 centers
  const insertCenter = db.prepare(`
    INSERT INTO centers (id, name, type, address, lat, lng, open_time, close_time, lunch_start, lunch_end, avg_service_min)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of SEED_CENTERS) {
    insertCenter.run([
      c.id,
      c.name,
      c.type,
      c.address,
      c.lat,
      c.lng,
      c.open_time,
      c.close_time,
      c.lunch_start,
      c.lunch_end,
      c.avg_service_min,
    ]);
  }
  insertCenter.free();

  // Seed 4 weeks of hourly_stats (weekday 1..6, hour 8..17)
  const insertStat = db.prepare(`
    INSERT INTO hourly_stats (center_id, weekday, hour, avg_wait, samples)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const c of SEED_CENTERS) {
    const base = c.seed_wait > 35 ? c.avg_service_min * 3.1 : c.avg_service_min * 2.1;
    for (let weekday = 1; weekday <= 6; weekday++) {
      for (let hour = 8; hour <= 17; hour++) {
        const jitter = deterministicJitter(c.id, weekday, hour) * 3.5;
        const avgWait = Math.max(
          4,
          Math.round(base * weekdayMultiplier(weekday) * hourMultiplier(hour) + jitter)
        );
        // 4 weeks of history => 4 samples per weekday/hour bucket
        insertStat.run([c.id, weekday, hour, avgWait, 4]);
      }
    }
  }
  insertStat.free();

  // Seed a few trusted sample devices
  const seedDevices = [
    { fingerprint: 'seed-citizen-101', telegram_id: 'tg_demo_101', trust_score: 1.25 },
    { fingerprint: 'seed-citizen-102', telegram_id: 'tg_demo_102', trust_score: 1.1 },
    { fingerprint: 'seed-citizen-103', telegram_id: null, trust_score: 1.0 },
    { fingerprint: 'seed-citizen-104', telegram_id: 'tg_demo_104', trust_score: 1.15 },
  ];
  const insertDevice = db.prepare(`
    INSERT INTO devices (fingerprint, telegram_id, trust_score, report_count, flagged_count, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const d of seedDevices) {
    insertDevice.run([d.fingerprint, d.telegram_id, d.trust_score, 4, 0, isoAt(240)]);
  }
  insertDevice.free();

  const deviceIds = queryAll(db, 'SELECT id FROM devices ORDER BY id ASC').map((r) => r.id);

  // Seed starting reports + center_state for all 12 centers
  const insertReport = db.prepare(`
    INSERT INTO reports (center_id, device_id, wait_minutes, status, lat, lng, distance_m, trust_weight, is_flagged, source, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'seed', ?)
  `);
  const insertState = db.prepare(`
    INSERT INTO center_state (center_id, est_wait, status, confidence, report_count_30m, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  SEED_CENTERS.forEach((c, idx) => {
    const minsAgoBase = 1 + (idx % 4);
    const offsets = [minsAgoBase, minsAgoBase + 5, minsAgoBase + 10];
    const deltas = [0, -3, 4];

    offsets.forEach((minsAgo, rIdx) => {
      const waitVal = Math.max(0, c.seed_wait + deltas[rIdx]);
      const devId = deviceIds[(idx + rIdx) % deviceIds.length];
      insertReport.run([
        c.id,
        devId,
        waitVal,
        c.seed_status,
        c.lat + 0.0003 * (rIdx - 1),
        c.lng + 0.0002 * (rIdx - 1),
        45 + rIdx * 28,
        1.0,
        isoAt(minsAgo),
      ]);
    });

    const confidence = c.seed_status === 'Server Down' ? 0.82 : Number((0.76 + (idx % 4) * 0.05).toFixed(2));
    insertState.run([
      c.id,
      c.seed_wait,
      c.seed_status,
      confidence,
      3,
      isoAt(minsAgoBase),
    ]);
  });

  insertReport.free();
  insertState.free();
}

export function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

export function queryOne(db, sql, params = []) {
  const rows = queryAll(db, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function runSql(db, sql, params = []) {
  db.run(sql, params);
}

export function persistDb() {
  if (!dbInstance || !persistEnabled) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const data = dbInstance.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (err) {
    console.warn('[db] Persistence skipped (memory mode):', err.message);
    persistEnabled = false;
  }
}

export async function getDb() {
  if (dbInstance) return dbInstance;
  const wasmBinary = loadSqlWasmBinary();
  const SQL = await initSqlJs(wasmBinary ? { wasmBinary } : undefined);

  let buffer = null;
  try {
    if (fs.existsSync(DB_PATH)) {
      buffer = fs.readFileSync(DB_PATH);
    }
  } catch (err) {
    console.warn('[db] Could not read persisted DB, starting fresh:', err.message);
  }

  dbInstance = buffer ? new SQL.Database(buffer) : new SQL.Database();
  createSchema(dbInstance);
  seedAllData(dbInstance, { reset: false });
  persistDb();
  return dbInstance;
}

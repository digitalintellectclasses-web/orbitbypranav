import pg from 'pg';
import 'dotenv/config';

let pgPool = null;
let usePostgres = false;

// Try to connect to PostgreSQL
async function tryConnect() {
  try {
    pgPool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 3000,
    });
    // Test connection
    const client = await pgPool.connect();
    await client.query('SELECT 1');
    client.release();
    usePostgres = true;
    console.log('[DB] Connected to PostgreSQL');
    return true;
  } catch (err) {
    console.warn('[DB] PostgreSQL unavailable, using in-memory store:', err.message);
    pgPool = null;
    usePostgres = false;
    return false;
  }
}

const initialized = tryConnect();

// In-memory store
const memStore = {
  staff: [
    { id: 'staff-1', name: 'Alex Rivera', phone: '+1234567890', email: 'alex@orbit.app', role: 'field', avatar_url: null, created_at: new Date() },
    { id: 'staff-2', name: 'Jordan Chen', phone: '+1234567891', email: 'jordan@orbit.app', role: 'field', avatar_url: null, created_at: new Date() },
    { id: 'staff-3', name: 'Sam Williams', phone: '+1234567892', email: 'sam@orbit.app', role: 'field', avatar_url: null, created_at: new Date() },
    { id: 'staff-4', name: 'Taylor Brooks', phone: '+1234567893', email: 'taylor@orbit.app', role: 'field', avatar_url: null, created_at: new Date() },
    { id: 'staff-5', name: 'Casey Morgan', phone: '+1234567894', email: 'casey@orbit.app', role: 'field', avatar_url: null, created_at: new Date() },
  ],
  shifts: [],
  locations: [],
  geofences: [],
  geofenceEvents: [],
  sosAlerts: [],
  shiftReports: [],
  nextLocId: 1,
  nextGeofenceEventId: 1,
};

export async function query(text, params) {
  if (usePostgres && pgPool) {
    try {
      const result = await pgPool.query(text, params);
      return result;
    } catch (err) {
      // Fall back to in-memory on error
      console.warn('[DB] Postgres query failed, falling back:', err.message);
    }
  }
  return memQuery(text, params);
}

function memQuery(text, params) {
  const lower = text.toLowerCase().trim();

  // Handle SELECT
  if (lower.startsWith('select')) {
    return memSelect(text, params);
  }
  // Handle INSERT ... RETURNING
  if (lower.startsWith('insert')) {
    return memInsert(text, params);
  }
  // Handle UPDATE
  if (lower.startsWith('update')) {
    return memUpdate(text, params);
  }

  return { rows: [], rowCount: 0 };
}

function memSelect(text, params) {
  const lower = text.toLowerCase();

  if (lower.includes('from staff')) {
    let rows = [...memStore.staff];
    if (lower.includes('where')) {
      if (lower.includes('id = $1') || lower.includes('id = $')) {
        const idx = text.indexOf('id = $');
        if (idx > -1) {
          const paramIdx = parseInt(text[idx + 6]) - 1;
          rows = rows.filter(s => s.id === params[paramIdx]);
        }
      }
    }
    if (lower.includes('order by name')) {
      rows.sort((a, b) => a.name.localeCompare(b.name));
    }
    // Select specific columns
    const selectMatch = text.match(/select\s+(.*?)\s+from/i);
    if (selectMatch) {
      const cols = selectMatch[1].split(',').map(c => c.trim().replace(/.*?\bas\b\s+/, '').trim());
      if (cols[0] !== '*') {
        rows = rows.map(r => {
          const obj = {};
          cols.forEach(c => { obj[c] = r[c]; });
          return obj;
        });
      }
    }
    return { rows, rowCount: rows.length };
  }

  if (lower.includes('from shifts')) {
    let rows = [...memStore.shifts];
    if (lower.includes("status = 'active'")) {
      rows = rows.filter(s => s.status === 'active');
    }
    if (lower.includes('staff_id = $1')) {
      rows = rows.filter(s => s.staff_id === params[0]);
    }
    if (lower.includes("status = 'active' and ")) {
      rows = rows.filter(s => s.status === 'active');
    }

    // If joining with staff
    if (lower.includes('join staff')) {
      rows = rows.map(s => {
        const staff = memStore.staff.find(st => st.id === s.staff_id);
        const lastLoc = memStore.locations.filter(l => l.staff_id === s.staff_id).sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at))[0];
        return {
          id: s.id,
          staff_id: s.staff_id,
          staff_name: staff?.name || 'Unknown',
          phone: staff?.phone,
          started_at: s.started_at,
          lat: lastLoc?.lat || null,
          lng: lastLoc?.lng || null,
          speed: lastLoc?.speed || 0,
          battery_level: lastLoc?.battery_level || null,
          is_charging: lastLoc?.is_charging || false,
          last_seen: lastLoc?.recorded_at || null,
          device_info: s.device_info || {},
        };
      });
    }

    return { rows, rowCount: rows.length };
  }

  if (lower.includes('from locations')) {
    let rows = [...memStore.locations];
    // Subquery patterns (for max/battery)
    const isSubquery = lower.includes('where staff_id = $1') && lower.includes('order by recorded_at desc limit 1');
    if (lower.includes("recorded_at > now() - interval")) {
      const parts = text.match(/interval\s+'(\d+)\s+hours'/i);
      if (parts) {
        const cutoff = new Date(Date.now() - parseInt(parts[1]) * 3600000);
        rows = rows.filter(l => new Date(l.recorded_at) > cutoff);
      }
    }
    if (lower.includes('staff_id = $1')) {
      rows = rows.filter(l => l.staff_id === params[0]);
    }
    // ORDER BY
    if (lower.includes('order by recorded_at asc')) {
      rows.sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at));
    } else if (lower.includes('order by recorded_at desc')) {
      rows.sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at));
    }
    // Limit 1
    if (lower.includes('limit 1')) {
      rows = [rows[0]].filter(Boolean);
    }
    // Subquery: just get the first row
    if (isSubquery) {
      return { rows: [rows[0]].filter(Boolean), rowCount: Math.min(rows.length, 1) };
    }
    return { rows, rowCount: rows.length };
  }

  if (lower.includes('from shift_reports')) {
    return { rows: [], rowCount: 0 };
  }

  return { rows: [], rowCount: 0 };
}

function memInsert(text, params) {
  const lower = text.toLowerCase();

  if (lower.includes('into shifts')) {
    const id = `shift-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const shift = {
      id,
      staff_id: params[0],
      status: 'active',
      device_info: typeof params[1] === 'string' ? JSON.parse(params[1]) : (params[1] || {}),
      started_at: new Date(),
      ended_at: null,
    };
    memStore.shifts.push(shift);
    return { rows: [{ id, status: 'active', started_at: shift.started_at }], rowCount: 1 };
  }

  if (lower.includes('into locations')) {
    const loc = {
      id: memStore.nextLocId++,
      shift_id: params[0],
      staff_id: params[1],
      lat: params[2],
      lng: params[3],
      speed: params[4] || 0,
      heading: params[5] || 0,
      accuracy: params[6] || 0,
      altitude: params[7] || 0,
      battery_level: params[8] || null,
      is_charging: params[9] || false,
      recorded_at: new Date(),
    };
    memStore.locations.push(loc);
    return { rows: [loc], rowCount: 1 };
  }

  return { rows: [], rowCount: 0 };
}

function memUpdate(text, params) {
  const lower = text.toLowerCase();

  if (lower.includes('set status')) {
    // UPDATE shifts SET status = $1, ended_at = NOW() WHERE id = $2 AND status = $3
    const shiftIdx = memStore.shifts.findIndex(s => s.id === params[1]);
    if (shiftIdx > -1 && memStore.shifts[shiftIdx].status === params[2]) {
      memStore.shifts[shiftIdx].status = params[0];
      memStore.shifts[shiftIdx].ended_at = new Date();
    }
    return { rows: [], rowCount: shiftIdx > -1 ? 1 : 0 };
  }

  return { rows: [], rowCount: 0 };
}

export async function getClient() {
  if (usePostgres && pgPool) {
    return pgPool.connect();
  }
  return null;
}

export function getMemStore() {
  return memStore;
}

export default { query, getClient };

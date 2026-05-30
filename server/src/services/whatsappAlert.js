import { query, getMemStore } from '../db/index.js';

const WORK_HOURS_START = 6;
const WORK_HOURS_END = 22;
const OFFLINE_THRESHOLD_MINUTES = 30;

export async function checkOfflineStaff() {
  try {
    const now = new Date();
    const hour = now.getHours();
    if (hour < WORK_HOURS_START || hour >= WORK_HOURS_END) return [];

    // Try PostgreSQL first, fall back to in-memory
    try {
      const offline = await query(`
        SELECT s.id, s.name, s.phone, sh.id as shift_id, sh.started_at,
          (SELECT recorded_at FROM locations WHERE staff_id = s.id ORDER BY recorded_at DESC LIMIT 1) as last_seen,
          (SELECT lat FROM locations WHERE staff_id = s.id ORDER BY recorded_at DESC LIMIT 1) as last_lat,
          (SELECT lng FROM locations WHERE staff_id = s.id ORDER BY recorded_at DESC LIMIT 1) as last_lng
        FROM staff s
        JOIN shifts sh ON sh.staff_id = s.id AND sh.status = 'active'
        WHERE (
          SELECT EXTRACT(EPOCH FROM (NOW() - MAX(recorded_at)))
          FROM locations WHERE staff_id = s.id
        ) > $1
      `, [OFFLINE_THRESHOLD_MINUTES * 60]);
      return offline.rows.map(staff => ({
        ...staff,
        waUrl: generateWhatsAppUrl(staff),
      }));
    } catch {
      // In-memory fallback
      const store = getMemStore();
      const cutoff = new Date(Date.now() - OFFLINE_THRESHOLD_MINUTES * 60 * 1000);
      const activeShifts = store.shifts.filter(s => s.status === 'active');

      const results = [];
      for (const shift of activeShifts) {
        const staff = store.staff.find(s => s.id === shift.staff_id);
        if (!staff) continue;
        const locs = store.locations.filter(l => l.staff_id === staff.id).sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at));
        const lastLoc = locs[0];

        if (!lastLoc || new Date(lastLoc.recorded_at) < cutoff) {
          results.push({
            id: staff.id,
            name: staff.name,
            phone: staff.phone,
            shift_id: shift.id,
            started_at: shift.started_at,
            last_seen: lastLoc?.recorded_at || null,
            last_lat: lastLoc?.lat || null,
            last_lng: lastLoc?.lng || null,
            waUrl: generateWhatsAppUrl({
              name: staff.name,
              phone: staff.phone,
              started_at: shift.started_at,
              last_seen: lastLoc?.recorded_at || null,
              last_lat: lastLoc?.lat || null,
              last_lng: lastLoc?.lng || null,
            }),
          });
        }
      }
      return results;
    }
  } catch (err) {
    console.error('[WhatsApp Alert] Error:', err.message);
    return [];
  }
}

function generateWhatsAppUrl(staff) {
  const message = encodeURIComponent(
    `🚨 *Orbit Alert*\nStaff member *${staff.name}* has been offline for over ${OFFLINE_THRESHOLD_MINUTES} minutes.\n\n` +
    `Shift started: ${new Date(staff.started_at).toLocaleString()}\n` +
    `Last seen: ${staff.last_seen ? new Date(staff.last_seen).toLocaleString() : 'N/A'}\n` +
    `Last location: https://maps.google.com/?q=${staff.last_lat},${staff.last_lng}\n\n` +
    `Please check on them immediately.`
  );
  return `https://wa.me/${staff.phone?.replace(/[^0-9]/g, '')}?text=${message}`;
}

export async function getWhatsAppUrl(staffId) {
  try {
    try {
      const staff = await query(
        `SELECT s.name, s.phone, sh.started_at,
          (SELECT recorded_at FROM locations WHERE staff_id = s.id ORDER BY recorded_at DESC LIMIT 1) as last_seen,
          (SELECT lat FROM locations WHERE staff_id = s.id ORDER BY recorded_at DESC LIMIT 1) as last_lat,
          (SELECT lng FROM locations WHERE staff_id = s.id ORDER BY recorded_at DESC LIMIT 1) as last_lng
        FROM staff s
        LEFT JOIN shifts sh ON sh.staff_id = s.id AND sh.status = 'active'
        WHERE s.id = $1`,
        [staffId]
      );
      if (staff.rows.length === 0) return null;
      return generateWhatsAppUrl(staff.rows[0]);
    } catch {
      const store = getMemStore();
      const staff = store.staff.find(s => s.id === staffId);
      if (!staff) return null;
      const shift = store.shifts.find(s => s.staff_id === staffId && s.status === 'active');
      const locs = store.locations.filter(l => l.staff_id === staffId).sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at));
      const lastLoc = locs[0];
      return generateWhatsAppUrl({
        name: staff.name,
        phone: staff.phone,
        started_at: shift?.started_at || new Date(),
        last_seen: lastLoc?.recorded_at || null,
        last_lat: lastLoc?.lat || null,
        last_lng: lastLoc?.lng || null,
      });
    }
  } catch (err) {
    console.error('[WhatsApp URL] Error:', err.message);
    return null;
  }
}

export { OFFLINE_THRESHOLD_MINUTES };

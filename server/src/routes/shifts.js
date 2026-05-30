import { Router } from 'express';
import { query } from '../db/index.js';

const router = Router();

router.post('/start', async (req, res) => {
  const { staffId, deviceInfo } = req.body;
  try {
    const activeShift = await query(
      "SELECT id FROM shifts WHERE staff_id = $1 AND status = 'active' LIMIT 1",
      [staffId]
    );
    if (activeShift.rows.length > 0) {
      return res.json({ shiftId: activeShift.rows[0].id, resumed: true });
    }

    const result = await query(
      'INSERT INTO shifts (staff_id, device_info) VALUES ($1, $2) RETURNING id, status, started_at',
      [staffId, JSON.stringify(deviceInfo || {})]
    );
    res.status(201).json({ shiftId: result.rows[0].id, resumed: false, ...result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/end', async (req, res) => {
  const { shiftId } = req.body;
  try {
    await query("UPDATE shifts SET status = 'ended', ended_at = NOW() WHERE id = $1", [shiftId]);
    await generateShiftReport(shiftId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/active', async (req, res) => {
  try {
    const result = await query(`
      SELECT s.id, s.staff_id, st.name as staff_name, st.phone, s.started_at, s.device_info,
        (SELECT lat FROM locations WHERE staff_id = s.staff_id ORDER BY recorded_at DESC LIMIT 1) as lat,
        (SELECT lng FROM locations WHERE staff_id = s.staff_id ORDER BY recorded_at DESC LIMIT 1) as lng,
        (SELECT speed FROM locations WHERE staff_id = s.staff_id ORDER BY recorded_at DESC LIMIT 1) as speed,
        (SELECT battery_level FROM locations WHERE staff_id = s.staff_id ORDER BY recorded_at DESC LIMIT 1) as battery_level,
        (SELECT is_charging FROM locations WHERE staff_id = s.staff_id ORDER BY recorded_at DESC LIMIT 1) as is_charging,
        (SELECT recorded_at FROM locations WHERE staff_id = s.staff_id ORDER BY recorded_at DESC LIMIT 1) as last_seen
      FROM shifts s
      JOIN staff st ON s.staff_id = st.id
      WHERE s.status = 'active'
      ORDER BY s.started_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function generateShiftReport(shiftId) {
  try {
    const shift = await query('SELECT staff_id, started_at, ended_at FROM shifts WHERE id = $1', [shiftId]);
    if (shift.rows.length === 0) return;
    const { staff_id, started_at, ended_at } = shift.rows[0];

    const locs = await query(
      'SELECT lat, lng, speed, recorded_at FROM locations WHERE shift_id = $1 ORDER BY recorded_at',
      [shiftId]
    );

    if (locs.rows.length === 0) return;

    let totalDistance = 0;
    let totalIdleSeconds = 0;
    let totalActiveSeconds = 0;
    const stayEvents = [];
    let stayStart = null;
    let stayPoints = [];

    for (let i = 1; i < locs.rows.length; i++) {
      const prev = locs.rows[i - 1];
      const curr = locs.rows[i];
      const dist = haversine(prev.lat, prev.lng, curr.lat, curr.lng);
      totalDistance += dist;

      const timeDiff = (new Date(curr.recorded_at) - new Date(prev.recorded_at)) / 1000;

      if (curr.speed < 0.5) {
        totalIdleSeconds += timeDiff;
        if (!stayStart) {
          stayStart = prev.recorded_at;
          stayPoints = [{ lat: prev.lat, lng: prev.lng }];
        }
        stayPoints.push({ lat: curr.lat, lng: curr.lng });
      } else {
        totalActiveSeconds += timeDiff;
        if (stayStart && timeDiff > 600) {
          stayEvents.push({
            start: stayStart,
            end: prev.recorded_at,
            duration_minutes: Math.round((new Date(prev.recorded_at) - new Date(stayStart)) / 60000),
            centroid: {
              lat: stayPoints.reduce((s, p) => s + p.lat, 0) / stayPoints.length,
              lng: stayPoints.reduce((s, p) => s + p.lng, 0) / stayPoints.length,
            },
          });
        }
        stayStart = null;
        stayPoints = [];
      }
    }

    await query(
      `INSERT INTO shift_reports (shift_id, staff_id, total_distance_km, total_idle_minutes, total_active_minutes, stay_events)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
      [
        shiftId,
        staff_id,
        Math.round(totalDistance * 100) / 100,
        Math.round(totalIdleSeconds / 60),
        Math.round(totalActiveSeconds / 60),
        JSON.stringify(stayEvents),
      ]
    );
  } catch (err) {
    console.error('[Report] Generation error:', err.message);
  }
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default router;

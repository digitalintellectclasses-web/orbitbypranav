import { Router } from 'express';
import { query } from '../db/index.js';

const router = Router();

router.get('/history/:staffId', async (req, res) => {
  const { staffId } = req.params;
  const hours = parseInt(req.query.hours) || 8;
  try {
    const result = await query(
      `SELECT lat, lng, speed, heading, accuracy, altitude, battery_level, is_charging, recorded_at
       FROM locations
       WHERE staff_id = $1 AND recorded_at > NOW() - INTERVAL '${hours} hours'
       ORDER BY recorded_at ASC`,
      [staffId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/stay-events/:staffId', async (req, res) => {
  const { staffId } = req.params;
  const hours = parseInt(req.query.hours) || 8;
  try {
    const locs = await query(
      `SELECT lat, lng, speed, recorded_at
       FROM locations
       WHERE staff_id = $1 AND recorded_at > NOW() - INTERVAL '${hours} hours'
       ORDER BY recorded_at ASC`,
      [staffId]
    );

    const stayEvents = [];
    let stayStart = null;
    let stayPoints = [];

    for (let i = 1; i < locs.rows.length; i++) {
      const prev = locs.rows[i - 1];
      const curr = locs.rows[i];
      const timeDiff = (new Date(curr.recorded_at) - new Date(prev.recorded_at)) / 1000;

      if (curr.speed < 0.5) {
        if (!stayStart) {
          stayStart = prev.recorded_at;
          stayPoints = [{ lat: prev.lat, lng: prev.lng }];
        }
        stayPoints.push({ lat: curr.lat, lng: curr.lng });
      } else {
        if (stayStart && timeDiff > 600) {
          const durationMin = Math.round((new Date(prev.recorded_at) - new Date(stayStart)) / 60000);
          if (durationMin >= 10) {
            stayEvents.push({
              start: stayStart,
              end: prev.recorded_at,
              duration_minutes: durationMin,
              centroid: {
                lat: stayPoints.reduce((s, p) => s + p.lat, 0) / stayPoints.length,
                lng: stayPoints.reduce((s, p) => s + p.lng, 0) / stayPoints.length,
              },
            });
          }
        }
        stayStart = null;
        stayPoints = [];
      }
    }

    res.json(stayEvents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/batch', async (req, res) => {
  const { shiftId, staffId, points } = req.body;
  if (!Array.isArray(points) || points.length === 0) {
    return res.status(400).json({ error: 'No points provided' });
  }
  try {
    const values = points.map((p, i) =>
      `($${i * 10 + 1}, $${i * 10 + 2}, $${i * 10 + 3}, $${i * 10 + 4}, $${i * 10 + 5}, $${i * 10 + 6}, $${i * 10 + 7}, $${i * 10 + 8}, $${i * 10 + 9}, $${i * 10 + 10})`
    ).join(',');
    const params = points.flatMap(p => [
      shiftId, staffId, p.lat, p.lng, p.speed || 0,
      p.heading || 0, p.accuracy || 0, p.altitude || 0,
      p.batteryLevel, p.isCharging || false,
    ]);
    await query(
      `INSERT INTO locations (shift_id, staff_id, lat, lng, speed, heading, accuracy, altitude, battery_level, is_charging) VALUES ${values}`,
      params
    );
    res.json({ inserted: points.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

import { Router } from 'express';
import { query } from '../db/index.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const result = await query('SELECT id, name, phone, email, role, avatar_url, created_at FROM staff ORDER BY name');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const result = await query('SELECT id, name, phone, email, role, avatar_url, created_at FROM staff WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Staff not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { name, phone, email, role } = req.body;
  try {
    const result = await query(
      'INSERT INTO staff (name, phone, email, role) VALUES ($1, $2, $3, $4) RETURNING id, name, phone, email, role, created_at',
      [name, phone, email, role || 'field']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/status', async (req, res) => {
  try {
    const shift = await query(
      "SELECT id, status, started_at FROM shifts WHERE staff_id = $1 AND status = 'active' LIMIT 1",
      [req.params.id]
    );
    if (shift.rows.length === 0) {
      return res.json({ status: 'offline', lastShift: null });
    }

    const lastLoc = await query(
      'SELECT lat, lng, speed, recorded_at FROM locations WHERE staff_id = $1 ORDER BY recorded_at DESC LIMIT 1',
      [req.params.id]
    );

    res.json({
      status: 'active',
      shiftId: shift.rows[0].id,
      startedAt: shift.rows[0].started_at,
      lastLocation: lastLoc.rows[0] || null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

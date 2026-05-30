import { Server } from 'socket.io';
import { query } from './db/index.js';

const STAFF_ROOM = 'staff';
const ADMIN_ROOM = 'admin';

let io;

export function setupSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
      methods: ['GET', 'POST'],
    },
    pingInterval: 10000,
    pingTimeout: 5000,
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    socket.on('staff:join', async ({ staffId, name, shiftId }) => {
      socket.data.staffId = staffId;
      socket.data.role = 'staff';
      socket.data.shiftId = shiftId;
      socket.join(STAFF_ROOM);
      console.log(`[Socket] Staff joined: ${name} (${staffId})`);

      io.to(ADMIN_ROOM).emit('staff:online', { staffId, name, shiftId, timestamp: new Date() });
    });

    socket.on('admin:join', () => {
      socket.data.role = 'admin';
      socket.join(ADMIN_ROOM);
      console.log(`[Socket] Admin joined: ${socket.id}`);
    });

    socket.on('location:update', async (data) => {
      if (socket.data.role !== 'staff') return;
      const { lat, lng, speed, heading, accuracy, altitude, batteryLevel, isCharging } = data;
      const staffId = socket.data.staffId;
      const shiftId = socket.data.shiftId;

      try {
        await query(
          `INSERT INTO locations (shift_id, staff_id, lat, lng, speed, heading, accuracy, altitude, battery_level, is_charging)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [shiftId, staffId, lat, lng, speed || 0, heading || 0, accuracy || 0, altitude || 0, batteryLevel, isCharging]
        );
      } catch (err) {
        console.error('[Socket] DB insert error:', err.message);
      }

      io.to(ADMIN_ROOM).emit('location:broadcast', {
        staffId,
        lat,
        lng,
        speed: speed || 0,
        heading: heading || 0,
        batteryLevel,
        isCharging,
        timestamp: new Date(),
      });
    });

    socket.on('staff:ping', ({ targetStaffId, adminName }) => {
      io.to(STAFF_ROOM).emit('staff:pinged', {
        from: adminName || 'Admin',
        message: 'Admin needs your attention',
      });
    });

    socket.on('sos:trigger', ({ staffId, shiftId, lat, lng, message }) => {
      io.to(ADMIN_ROOM).emit('sos:alert', { staffId, shiftId, lat, lng, message, timestamp: new Date() });
    });

    socket.on('admin:broadcast', ({ message }) => {
      io.to(STAFF_ROOM).emit('admin:broadcast', { message, timestamp: new Date() });
    });

    socket.on('dispatch:assign', ({ staffId, job }) => {
      io.to(STAFF_ROOM).emit('dispatch:assigned', { staffId, job, timestamp: new Date() });
    });

    socket.on('staff:status', ({ status }) => {
      if (socket.data.role !== 'staff') return;
      io.to(ADMIN_ROOM).emit('staff:status_change', {
        staffId: socket.data.staffId,
        status,
        timestamp: new Date(),
      });
    });

    socket.on('disconnect', async () => {
      if (socket.data.role === 'staff' && socket.data.staffId) {
        io.to(ADMIN_ROOM).emit('staff:offline', {
          staffId: socket.data.staffId,
          timestamp: new Date(),
        });

        if (socket.data.shiftId) {
          try {
            await query('UPDATE shifts SET status = $1, ended_at = NOW() WHERE id = $2 AND status = $3',
              ['ended', socket.data.shiftId, 'active']);
          } catch (err) {
            console.error('[Socket] Shift end error:', err.message);
          }
        }
      }
      console.log(`[Socket] Disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getIO() {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}

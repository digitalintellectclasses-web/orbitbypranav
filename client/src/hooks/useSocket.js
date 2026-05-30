import { useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../utils/constants';

export default function useSocket({ role, staffId, shiftId, onEvent } = {}) {
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log(`[Socket] Connected as ${role}`);

      if (role === 'staff') {
        socket.emit('staff:join', { staffId, name: localStorage.getItem('orbit_staff_name'), shiftId });
      } else if (role === 'admin') {
        socket.emit('admin:join');
      }
    });

    socket.on('disconnect', (reason) => {
      console.log(`[Socket] Disconnected: ${reason}`);
    });

    socket.on('connect_error', (err) => {
      console.error('[Socket] Connection error:', err.message);
    });

    if (onEvent) {
      const events = [
        'location:broadcast',
        'staff:online',
        'staff:offline',
        'staff:status_change',
        'staff:pinged',
        'sos:alert',
        'admin:broadcast',
        'dispatch:assigned',
      ];
      events.forEach((event) => {
        socket.on(event, (data) => onEvent(event, data));
      });
    }

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [role, staffId, shiftId]);

  const emit = useCallback((event, data) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit(event, data);
    }
  }, []);

  return { socket: socketRef.current, emit };
}

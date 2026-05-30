export const USE_FIREBASE = import.meta.env.VITE_USE_FIREBASE === 'true';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || (import.meta.env.PROD ? '' : 'http://localhost:4000');
export const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:4000');
export const GPS_INTERVAL_MS = 15000;
export const OFFLINE_THRESHOLD_MS = 30 * 60 * 1000;
export const WORK_HOURS = { start: 6, end: 22 };
export const STAY_EVENT_MIN_MINUTES = 10;
export const HISTORY_HOURS = 8;

export const STATUS = {
  LIVE: 'live',
  IDLE: 'idle',
  MOVING: 'moving',
  OFFLINE: 'offline',
};

export const COLORS = {
  neonGreen: '#39ff14',
  electricBlue: '#00d4ff',
  softGrey: '#6b7280',
  amber: '#f59e0b',
  red: '#ef4444',
  purple: '#bf40ff',
};

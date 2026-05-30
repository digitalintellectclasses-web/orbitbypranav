import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import GlassCard from '../shared/GlassCard';
import StatusBadge from '../shared/StatusBadge';
import RelativeTime from '../shared/RelativeTime';
import BatteryIcon from '../shared/BatteryIcon';
import { API_URL, HISTORY_HOURS, USE_FIREBASE } from '../../utils/constants';
import { db, ref, get as fbGet, query, orderByChild, limitToLast } from '../../firebase';

export default function HistoryPanel({ staff, onClose }) {
  const [history, setHistory] = useState([]);
  const [stayEvents, setStayEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('history');

  const staffId = staff.id || staff.staffId;

  useEffect(() => {
    setLoading(true);
    if (USE_FIREBASE) {
      loadFirebaseHistory(staff, setHistory, setStayEvents, setLoading);
    } else {
      loadApiHistory(staffId, setHistory, setStayEvents, setLoading);
    }
  }, [staffId]);

  const totalDist = history.length > 1 ? calcDistance(history) : 0;
  const totalTime = history.length > 1 ? (new Date(history[history.length - 1]?.recorded_at || history[history.length - 1]?.timestamp) - new Date(history[0]?.recorded_at || history[0]?.timestamp)) / 1000 / 60 : 0;

  return (
    <AnimatePresence>
      <motion.div initial={{ opacity: 0, x: 300 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 300 }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="absolute top-0 right-0 bottom-0 w-96 z-[2000] glass border-l border-white/10 overflow-hidden flex flex-col">
        <div className="glass border-b border-white/5 px-4 py-3 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display font-semibold text-sm">{staff.name}</h2>
              <StatusBadge status={staff.status} pulse />
            </div>
            <div className="flex items-center gap-3 mt-1">
              {staff.phone && <span className="text-xs text-white/40">{staff.phone}</span>}
              {staff.batteryLevel != null && <BatteryIcon level={USE_FIREBASE ? staff.batteryLevel : staff.batteryLevel * 100} isCharging={staff.isCharging} size={14} />}
            </div>
          </div>
          <button onClick={onClose} className="text-white/30 hover:text-white/60 text-lg leading-none">&times;</button>
        </div>

        <div className="flex border-b border-white/5">
          {['history', 'replay', 'report'].map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 py-2 text-xs font-medium transition-all ${tab === t ? 'text-neon-green border-b-2 border-neon-green' : 'text-white/30 hover:text-white/50'}`}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                className="w-6 h-6 border-2 border-neon-green/30 border-t-neon-green rounded-full" />
            </div>
          ) : tab === 'history' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <GlassCard className="!p-3 !rounded-xl">
                  <p className="text-xs text-white/30">Distance</p>
                  <p className="text-lg font-semibold text-neon-blue">{totalDist.toFixed(1)} km</p>
                </GlassCard>
                <GlassCard className="!p-3 !rounded-xl">
                  <p className="text-xs text-white/30">Duration</p>
                  <p className="text-lg font-semibold text-neon-green">{Math.round(totalTime)} min</p>
                </GlassCard>
              </div>

              {stayEvents.length > 0 && (
                <div>
                  <h3 className="text-xs text-white/30 uppercase tracking-wider mb-2">Stay Events ({stayEvents.length})</h3>
                  <div className="space-y-2">
                    {stayEvents.map((evt, i) => (
                      <GlassCard key={i} className="!p-3 !rounded-xl border-amber/20">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs font-medium text-amber">Stop #{i + 1}</p>
                            <p className="text-xs text-white/40">{evt.duration_minutes} min</p>
                          </div>
                          <span className="text-[10px] text-white/30 font-mono">
                            {evt.centroid?.lat?.toFixed(4)}, {evt.centroid?.lng?.toFixed(4)}
                          </span>
                        </div>
                      </GlassCard>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs text-white/30 uppercase tracking-wider mb-2">Recent Positions</h3>
                <div className="space-y-1">
                  {history.slice(-10).reverse().map((p, i) => (
                    <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-white/5 last:border-0">
                      <span className="font-mono text-white/40">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-white/30">{p.speed != null ? `${(p.speed * 3.6).toFixed(0)} km/h` : '—'}</span>
                        <RelativeTime timestamp={p.recorded_at || p.timestamp} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : tab === 'replay' ? (
            <div className="flex items-center justify-center h-full text-white/30 text-sm">
              <div className="text-center">
                <p className="text-3xl mb-2">🎬</p>
                <p>Route replay coming soon</p>
                <p className="text-xs mt-1">{history.length} data points available</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-white/30 text-sm">
              <div className="text-center">
                <p className="text-3xl mb-2">📊</p>
                <p>Shift report available when shift ends</p>
                <p className="text-xs mt-1">Distance: {totalDist.toFixed(1)}km | Time: {Math.round(totalTime)}min</p>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

async function loadFirebaseHistory(staff, setHistory, setStayEvents, setLoading) {
  try {
    if (!staff.shiftId) { setLoading(false); return; }
    const locRef = ref(db, `locations/${staff.shiftId}`);
    const snap = await fbGet(locRef);
    const data = snap.val();
    if (!data) { setLoading(false); return; }

    const points = Object.values(data).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    setHistory(points);

    const stays = detectStayEvents(points);
    setStayEvents(stays);
    setLoading(false);
  } catch (err) {
    console.error('[HistoryPanel] Firebase load error:', err);
    setLoading(false);
  }
}

async function loadApiHistory(staffId, setHistory, setStayEvents, setLoading) {
  try {
    const [hist, stays] = await Promise.all([
      fetch(`${API_URL}/api/locations/history/${staffId}?hours=${HISTORY_HOURS}`).then(r => r.json()),
      fetch(`${API_URL}/api/locations/stay-events/${staffId}?hours=${HISTORY_HOURS}`).then(r => r.json()),
    ]);
    setHistory(hist || []);
    setStayEvents(stays || []);
    setLoading(false);
  } catch {
    setLoading(false);
  }
}

function detectStayEvents(points) {
  const events = [];
  let stayStart = null;
  let stayPoints = [];

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const timeDiff = ((curr.timestamp || 0) - (prev.timestamp || 0)) / 1000;

    if ((curr.speed || 0) < 0.5) {
      if (!stayStart) { stayStart = prev.timestamp || prev.recorded_at; stayPoints = [{ lat: prev.lat, lng: prev.lng }]; }
      stayPoints.push({ lat: curr.lat, lng: curr.lng });
    } else {
      if (stayStart && timeDiff > 600) {
        const durationMin = Math.round(((curr.timestamp || 0) - (stayStart || 0)) / 60000);
        if (durationMin >= 10) {
          events.push({
            start: stayStart, end: prev.timestamp || prev.recorded_at, duration_minutes: durationMin,
            centroid: { lat: stayPoints.reduce((s, p) => s + p.lat, 0) / stayPoints.length, lng: stayPoints.reduce((s, p) => s + p.lng, 0) / stayPoints.length },
          });
        }
      }
      stayStart = null; stayPoints = [];
    }
  }
  return events;
}

function calcDistance(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversine(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return total;
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

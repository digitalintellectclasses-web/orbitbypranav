import { useState, useCallback, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import LiveMap from '../components/admin/LiveMap';
import StaffSidebar from '../components/admin/StaffSidebar';
import HistoryPanel from '../components/admin/HistoryPanel';
import ActivityLog from '../components/admin/ActivityLog';
import DispatchBoard from '../components/admin/DispatchBoard';
import GeofencePanel from '../components/admin/GeofencePanel';
import BroadcastModal from '../components/admin/BroadcastModal';
import { SOCKET_URL, API_URL, USE_FIREBASE } from '../utils/constants';
import { db, ref, push, set, onValue, off, query, orderByChild, equalTo, get as fbGet } from '../firebase';

export default function AdminDashboard() {
  const [staffList, setStaffList] = useState({});
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [activityLog, setActivityLog] = useState([]);
  const [showDispatch, setShowDispatch] = useState(false);
  const [showGeofence, setShowGeofence] = useState(false);
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const locationListeners = useRef({});

  const addLog = useCallback((entry) => {
    setActivityLog(prev => [{ id: Date.now(), ...entry, timestamp: new Date() }, ...prev].slice(0, 200));
  }, []);

  const handleSocketEvent = useCallback((event, data) => {
    switch (event) {
      case 'location:broadcast':
        setStaffList(prev => ({
          ...prev,
          [data.staffId]: {
            ...prev[data.staffId],
            lat: data.lat, lng: data.lng, speed: data.speed, heading: data.heading,
            batteryLevel: data.batteryLevel, isCharging: data.isCharging,
            lastSeen: data.timestamp, status: (data.speed || 0) > 2 ? 'moving' : 'live',
          },
        }));
        break;
      case 'staff:online':
        setStaffList(prev => ({
          ...prev,
          [data.staffId]: { ...prev[data.staffId], status: 'live', lastSeen: data.timestamp, shiftId: data.shiftId, name: data.name },
        }));
        addLog({ type: 'online', staffId: data.staffId, staffName: data.name });
        break;
      case 'staff:offline':
        setStaffList(prev => ({
          ...prev,
          [data.staffId]: { ...prev[data.staffId], status: 'offline', lastSeen: data.timestamp },
        }));
        addLog({ type: 'offline', staffId: data.staffId, staffName: staffList[data.staffId]?.name });
        break;
      case 'staff:status_change':
        setStaffList(prev => ({ ...prev, [data.staffId]: { ...prev[data.staffId], status: data.status } }));
        addLog({ type: 'status', staffId: data.staffId, staffName: staffList[data.staffId]?.name, detail: `→ ${data.status}` });
        break;
      case 'sos:alert':
        addLog({ type: 'sos', staffId: data.staffId, staffName: staffList[data.staffId]?.name, detail: 'SOS triggered!' });
        setStaffList(prev => ({ ...prev, [data.staffId]: { ...prev[data.staffId], sos: true, lat: data.lat, lng: data.lng } }));
        break;
    }
  }, [staffList, addLog]);

  // Firebase real-time listeners
  useEffect(() => {
    if (!USE_FIREBASE) return;

    const shiftsRef = ref(db, 'shifts');
    const onShiftsChange = onValue(shiftsRef, (snap) => {
      const data = snap.val();
      if (!data) { setStaffList({}); return; }

      const map = {};
      Object.entries(data).forEach(([shiftId, shift]) => {
        if (shift.status !== 'active') return;
        const sid = shift.staffId || shiftId;
        map[sid] = {
          id: sid,
          name: shift.staffName || 'Unknown',
          phone: shift.staffPhone,
          shiftId,
          status: 'live',
          lastSeen: shift.startedAt,
          startedAt: shift.startedAt,
          deviceInfo: shift.deviceInfo || {},
          ...(shift.currentLocation || {}),
        };

        // Listen to currentLocation sub-path for real-time updates
        const curRef = ref(db, `shifts/${shiftId}/currentLocation`);
        const prevListener = locationListeners.current[shiftId];
        if (prevListener) off(curRef, 'value', prevListener);

        const onLoc = (locSnap) => {
          const loc = locSnap.val();
          if (!loc) return;
          setStaffList(prev => ({
            ...prev,
            [sid]: {
              ...prev[sid],
              lat: loc.lat, lng: loc.lng, speed: loc.speed,
              heading: loc.heading, batteryLevel: loc.batteryLevel,
              isCharging: loc.isCharging, lastSeen: loc.updatedAt,
              status: (loc.speed || 0) > 2 ? 'moving' : 'live',
            },
          }));
        };
        locationListeners.current[shiftId] = onLoc;
        onValue(curRef, onLoc);
      });

      // Check for ended shifts
      Object.entries(data).forEach(([shiftId, shift]) => {
        if (shift.status === 'ended' && locationListeners.current[shiftId]) {
          off(ref(db, `shifts/${shiftId}/currentLocation`), 'value', locationListeners.current[shiftId]);
          delete locationListeners.current[shiftId];
          const sid = shift.staffId || shiftId;
          setStaffList(prev => ({ ...prev, [sid]: { ...prev[sid], status: 'offline' } }));
        }
      });

      setStaffList(prev => {
        const merged = { ...map };
        Object.entries(prev).forEach(([k, v]) => {
          if (!merged[k]) merged[k] = { ...v, status: 'offline' };
        });
        Object.entries(data).forEach(([, shift]) => {
          const sid = shift.staffId;
          if (sid && map[sid]) merged[sid] = { ...merged[sid], ...map[sid] };
        });
        return merged;
      });
    });

    // Listen to SOS alerts
    const sosRef = ref(db, 'sosAlerts');
    onValue(sosRef, (snap) => {
      const data = snap.val();
      if (!data) return;
      Object.values(data).forEach(alert => {
        if (alert.resolved) return;
        addLog({ type: 'sos', staffId: alert.staffId, staffName: alert.staffName || staffList[alert.staffId]?.name, detail: 'SOS triggered!' });
        setStaffList(prev => ({
          ...prev,
          [alert.staffId]: { ...prev[alert.staffId], sos: true, lat: alert.lat, lng: alert.lng, status: 'live' },
        }));
      });
    });

    return () => {
      off(shiftsRef, 'value', onShiftsChange);
      off(sosRef);
      Object.entries(locationListeners.current).forEach(([sid, listener]) => {
        off(ref(db, `shifts/${sid}/currentLocation`), 'value', listener);
      });
    };
  }, [USE_FIREBASE]);

  // Socket.io connection (non-Firebase mode)
  useEffect(() => {
    if (USE_FIREBASE) return;

    fetch(`${API_URL}/api/shifts/active`)
      .then(r => r.json())
      .then(active => {
        const map = {};
        active.forEach(s => {
          map[s.staff_id] = {
            id: s.staff_id, name: s.staff_name, phone: s.phone,
            lat: s.lat, lng: s.lng, speed: s.speed,
            batteryLevel: s.battery_level, isCharging: s.is_charging,
            lastSeen: s.last_seen, shiftId: s.id,
            deviceInfo: s.device_info || {},
            status: (s.speed || 0) > 2 ? 'moving' : 'live',
          };
        });
        setStaffList(map);
      })
      .catch(() => {});

    const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
    socket.on('connect', () => socket.emit('admin:join'));
    const events = ['location:broadcast', 'staff:online', 'staff:offline', 'staff:status_change', 'sos:alert'];
    events.forEach(e => socket.on(e, (data) => handleSocketEvent(e, data)));

    return () => { socket.removeAllListeners(); socket.disconnect(); };
  }, [USE_FIREBASE, handleSocketEvent]);

  const activeStaff = Object.values(staffList).filter(s => s.status !== 'offline' || s.lat);
  const offlineStaff = Object.values(staffList).filter(s => s.status === 'offline');

  return (
    <div className="h-screen bg-midnight flex overflow-hidden">
      <div className="flex-1 relative">
        <LiveMap staffList={staffList} selectedStaff={selectedStaff} onSelectStaff={setSelectedStaff} />

        <div className="absolute top-0 left-0 right-0 z-[1000] glass-strong border-b border-white/10 px-6 py-3 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-display font-bold text-neon-green tracking-wide">Orbit</h1>
            <span className="text-sm font-medium text-white/50">Command Center</span>
            <span className="text-xs font-mono font-bold text-white bg-white/10 px-2.5 py-1 rounded-md border border-white/10">
              {Object.keys(staffList).filter(k => staffList[k]?.status !== 'offline').length} ACTIVE
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowBroadcast(true)} className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg bg-white/5 text-white/80 hover:bg-white/15 hover:text-white border border-white/10 transition-colors">Broadcast</button>
            <button onClick={() => setShowDispatch(true)} className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg bg-white/5 text-white/80 hover:bg-white/15 hover:text-white border border-white/10 transition-colors">Dispatch</button>
            <button onClick={() => setShowGeofence(true)} className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg bg-white/5 text-white/80 hover:bg-white/15 hover:text-white border border-white/10 transition-colors">Geofence</button>
            <div className="w-px h-6 bg-white/10 mx-1"></div>
            <button onClick={() => setSidebarOpen(o => !o)} className="px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg bg-neon-green/10 text-neon-green border border-neon-green/20 hover:bg-neon-green/20 transition-all shadow-[0_0_10px_rgba(57,255,20,0.1)]">
              {sidebarOpen ? 'Hide Panel' : 'Show Panel'}
            </button>
          </div>
        </div>
      </div>

      {sidebarOpen && (
        <div className="w-80 lg:w-96 bg-midnight/95 border-l border-white/5 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto">
            <StaffSidebar staffList={activeStaff} offlineStaff={offlineStaff} selectedStaff={selectedStaff} onSelect={setSelectedStaff} onCall={null} />
          </div>
          <div className="border-t border-white/5">
            <ActivityLog log={activityLog} />
          </div>
        </div>
      )}

      {selectedStaff && <HistoryPanel staff={selectedStaff} onClose={() => setSelectedStaff(null)} />}

      {showDispatch && <DispatchBoard staffList={staffList} onClose={() => setShowDispatch(false)} />}
      {showGeofence && <GeofencePanel staffList={staffList} onClose={() => setShowGeofence(false)} />}
      {showBroadcast && <BroadcastModal onClose={() => setShowBroadcast(false)} />}
    </div>
  );
}

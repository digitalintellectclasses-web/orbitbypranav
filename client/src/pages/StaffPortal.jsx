import { useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { io } from 'socket.io-client';
import GlassCard from '../components/shared/GlassCard';
import StatusBadge from '../components/shared/StatusBadge';
import BatteryIcon from '../components/shared/BatteryIcon';
import OnboardingWizard from '../components/staff/OnboardingWizard';
import PulseIndicator from '../components/staff/PulseIndicator';
import BatteryMonitor from '../components/staff/BatteryMonitor';
import EndShiftButton from '../components/staff/EndShiftButton';
import StaffInfoForm from '../components/staff/StaffInfoForm';
import useGeolocation from '../hooks/useGeolocation';
import useWakeLock from '../hooks/useWakeLock';
import useBattery from '../hooks/useBattery';
import useSilentAudio from '../hooks/useSilentAudio';
import useOfflineQueue from '../hooks/useOfflineQueue';
import { SOCKET_URL, API_URL, USE_FIREBASE } from '../utils/constants';
import { db, ref, push, set, onValue, off } from '../firebase';

const PHASES = { REGISTRATION: 0, ONBOARDING: 1, SHIFT_ACTIVE: 2 };

export default function StaffPortal() {
  const [phase, setPhase] = useState(PHASES.REGISTRATION);
  const [staffInfo, setStaffInfo] = useState(null);
  const [shiftId, setShiftId] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [sosActive, setSosActive] = useState(false);
  const [sosHolding, setSosHolding] = useState(false);
  const socketRef = useRef(null);
  const fbrefShifts = useRef(null);
  const sosTimeout = useRef(null);
  const geoEnabled = phase === PHASES.SHIFT_ACTIVE && !isPaused;

  const battery = useBattery();
  const wakeLock = useWakeLock();
  const silentAudio = useSilentAudio();
  const offlineQueue = useOfflineQueue({
    onSync: async (batch) => {
      if (USE_FIREBASE) {
        if (shiftId) {
          const locRef = ref(db, `locations/${shiftId}`);
          const promises = batch.map(p => push(locRef, p));
          await Promise.all(promises);
        }
      } else if (socketRef.current?.connected && shiftId && staffInfo) {
        socketRef.current.emit('location:batch', { shiftId, staffId: staffInfo.id, points: batch });
      }
    },
  });

  const sendLocation = useCallback((pos) => {
    if (USE_FIREBASE) {
      if (!shiftId) return;
      const locRef = ref(db, `locations/${shiftId}`);
      push(locRef, {
        ...pos,
        staffId: staffInfo?.id,
        batteryLevel: battery.percentage,
        isCharging: battery.isCharging,
        timestamp: Date.now(),
      });
      const curRef = ref(db, `shifts/${shiftId}/currentLocation`);
      set(curRef, {
        lat: pos.lat, lng: pos.lng, speed: pos.speed,
        heading: pos.heading, accuracy: pos.accuracy,
        batteryLevel: battery.percentage, isCharging: battery.isCharging,
        updatedAt: Date.now(),
      });
    } else if (!socketRef.current?.connected || !shiftId) {
      offlineQueue.enqueue(pos);
    } else {
      socketRef.current.emit('location:update', {
        ...pos, shiftId, staffId: staffInfo?.id,
        batteryLevel: battery.percentage, isCharging: battery.isCharging,
      });
    }
  }, [shiftId, staffInfo, battery, offlineQueue]);

  const geo = useGeolocation({ enabled: geoEnabled, onPosition: sendLocation });

  const handleStepComplete = useCallback((stepId, granted) => {
    if (stepId === 'wakeLock' && granted) wakeLock.request();
    if (stepId === 'silentAudio' && granted) silentAudio.start();
  }, [wakeLock, silentAudio]);

  const handleStartShift = useCallback(async () => {
    try {
      let newShiftId;

      if (USE_FIREBASE) {
        const shiftsRef = ref(db, 'shifts');
        const detailedDeviceInfo = {
          battery: battery.percentage,
          platform: navigator.platform,
          userAgent: navigator.userAgent,
          language: navigator.language,
          memory: navigator.deviceMemory || 'unknown',
          cores: navigator.hardwareConcurrency || 'unknown',
          connection: navigator.connection ? navigator.connection.effectiveType : 'unknown',
          screen: `${window.screen.width}x${window.screen.height}`
        };

        const newRef = push(shiftsRef, {
          staffId: staffInfo.id,
          staffName: staffInfo.name,
          staffPhone: staffInfo.phone,
          status: 'active',
          startedAt: Date.now(),
          deviceInfo: detailedDeviceInfo,
        });
        newShiftId = newRef.key;
        setShiftId(newShiftId);
        fbrefShifts.current = newRef;

        // Listen for pings
        const pingRef = ref(db, `pings/${staffInfo.id}`);
        onValue(pingRef, (snap) => {
          const data = snap.val();
          if (!data) return;
          Object.values(data || {}).forEach(ping => {
            addNotification('ping', `${ping.from} needs your attention: ${ping.message || ''}`);
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification('Orbit - Ping', { body: `${ping.from}: ${ping.message}`, icon: '/icon-192.png' });
            }
          });
        });

        // Listen for broadcasts
        const bcRef = ref(db, 'broadcasts');
        onValue(bcRef, (snap) => {
          const data = snap.val();
          if (!data) return;
          const latest = Object.values(data).pop();
          if (latest) {
            addNotification('broadcast', latest.message);
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification('Orbit Broadcast', { body: latest.message, icon: '/icon-192.png' });
            }
          }
        });

        // Listen for dispatches
        const dispRef = ref(db, `dispatches/${staffInfo.id}`);
        onValue(dispRef, (snap) => {
          const data = snap.val();
          if (!data) return;
          Object.values(data || {}).forEach(d => {
            if (d.staffId === staffInfo.id) {
              addNotification('dispatch', `New job: ${d.job?.title || 'Assigned'}`);
            }
          });
        });
      } else {
        const detailedDeviceInfo = {
          battery: battery.percentage,
          platform: navigator.platform,
          userAgent: navigator.userAgent,
          language: navigator.language,
          memory: navigator.deviceMemory || 'unknown',
          cores: navigator.hardwareConcurrency || 'unknown',
          connection: navigator.connection ? navigator.connection.effectiveType : 'unknown',
          screen: `${window.screen.width}x${window.screen.height}`
        };

        const res = await fetch(`${API_URL}/api/shifts/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            staffId: staffInfo.id,
            deviceInfo: detailedDeviceInfo,
          }),
        });
        const data = await res.json();
        if (!data.shiftId) throw new Error(data.error || 'Failed to get shift ID');
        newShiftId = data.shiftId;
        setShiftId(data.shiftId);

        const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
        socketRef.current = socket;
        socket.on('connect', () => {
          socket.emit('staff:join', { staffId: staffInfo.id, name: staffInfo.name, shiftId: data.shiftId });
        });
        socket.on('staff:pinged', (data) => {
          addNotification('ping', `${data.from} needs your attention`);
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Orbit - Ping', { body: `${data.from}: ${data.message}`, icon: '/icon-192.png' });
          }
        });
        socket.on('admin:broadcast', (data) => {
          addNotification('broadcast', data.message);
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Orbit Broadcast', { body: data.message, icon: '/icon-192.png' });
          }
        });
        socket.on('dispatch:assigned', (data) => {
          if (data.staffId === staffInfo.id) {
            addNotification('dispatch', `New job: ${data.job?.title || 'Assigned'}`);
          }
        });

        if (geo.lat) {
          socket.emit('location:update', {
            lat: geo.lat, lng: geo.lng, speed: geo.speed, heading: geo.heading,
            shiftId: data.shiftId, staffId: staffInfo.id,
            batteryLevel: battery.percentage, isCharging: battery.isCharging,
          });
        }
      }

      setPhase(PHASES.SHIFT_ACTIVE);
    } catch (err) {
      console.error('Shift start error:', err);
    }
  }, [staffInfo, battery, geo, offlineQueue]);

  const handleEndShift = useCallback(async () => {
    if (USE_FIREBASE) {
      if (shiftId) {
        set(ref(db, `shifts/${shiftId}/status`), 'ended');
        set(ref(db, `shifts/${shiftId}/endedAt`), Date.now());
      }
      if (staffInfo) {
        off(ref(db, `pings/${staffInfo.id}`));
        off(ref(db, `dispatches/${staffInfo.id}`));
      }
      off(ref(db, 'broadcasts'));
    } else {
      try {
        if (shiftId) {
          await fetch(`${API_URL}/api/shifts/end`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ shiftId }),
          });
        }
      } catch (err) {
        console.error('Shift end error:', err);
      }
      geo.stopTracking();
      wakeLock.release();
      silentAudio.stop();
      if (socketRef.current) { socketRef.current.removeAllListeners(); socketRef.current.disconnect(); }
      offlineQueue.flush();
    }
    setPhase(PHASES.REGISTRATION);
    setShiftId(null);
    setIsPaused(false);
    setSosActive(false);
  }, [shiftId, staffInfo, geo, wakeLock, silentAudio, offlineQueue]);

  const addNotification = useCallback((type, message) => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, type, message }]);
    setTimeout(() => setNotifications(prev => prev.filter(n => n.id !== id)), 6000);
  }, []);

  const triggerSos = useCallback(() => {
    setSosActive(true);
    setSosHolding(false);
    if (USE_FIREBASE) {
      push(ref(db, 'sosAlerts'), {
        staffId: staffInfo?.id,
        staffName: staffInfo?.name,
        shiftId,
        lat: geo.lat,
        lng: geo.lng,
        message: 'Staff triggered SOS',
        timestamp: Date.now(),
        resolved: false,
      });
    } else if (socketRef.current?.connected) {
      socketRef.current.emit('sos:trigger', {
        staffId: staffInfo?.id, shiftId, lat: geo.lat, lng: geo.lng,
        message: 'Staff triggered SOS',
      });
    }
  }, [staffInfo, shiftId, geo, USE_FIREBASE]);

  const handleSosPointerDown = () => {
    setSosHolding(true);
    sosTimeout.current = setTimeout(() => {
      triggerSos();
    }, 1500); // Hold for 1.5s
  };

  const handleSosPointerUp = () => {
    setSosHolding(false);
    if (sosTimeout.current) clearTimeout(sosTimeout.current);
  };

  // Crash detection
  useEffect(() => {
    if (phase !== PHASES.SHIFT_ACTIVE || !window.DeviceMotionEvent) return;
    let lastAccel = { x: 0, y: 0, z: 0 };
    let crashTimer = null;

    const handler = (event) => {
      const accel = event.accelerationIncludingGravity;
      if (!accel) return;
      const delta = Math.abs(accel.x - lastAccel.x) + Math.abs(accel.y - lastAccel.y) + Math.abs(accel.z - lastAccel.z);
      lastAccel = { x: accel.x, y: accel.y, z: accel.z };

      if (delta > 40) {
        if (!crashTimer) {
          crashTimer = setTimeout(() => {
            if (USE_FIREBASE) {
              push(ref(db, 'sosAlerts'), {
                staffId: staffInfo?.id, staffName: staffInfo?.name, shiftId,
                lat: geo.lat, lng: geo.lng,
                message: 'Possible impact detected — staff may need assistance',
                timestamp: Date.now(), resolved: false,
              });
            } else if (socketRef.current?.connected) {
              socketRef.current.emit('sos:trigger', {
                staffId: staffInfo?.id, shiftId, lat: geo.lat, lng: geo.lng,
                message: 'Possible impact detected — staff may need assistance',
              });
            }
          }, 3000);
        }
      } else {
        if (crashTimer) { clearTimeout(crashTimer); crashTimer = null; }
      }
    };

    window.addEventListener('devicemotion', handler);
    return () => {
      window.removeEventListener('devicemotion', handler);
      if (crashTimer) clearTimeout(crashTimer);
    };
  }, [phase, staffInfo, shiftId, geo.lat, geo.lng, USE_FIREBASE]);

  if (phase === PHASES.REGISTRATION) {
    return (
      <StaffInfoForm onSubmit={(info) => {
        setStaffInfo(info);
        setPhase(PHASES.ONBOARDING);
      }} />
    );
  }

  if (phase === PHASES.ONBOARDING) {
    return <OnboardingWizard onComplete={handleStartShift} onStepComplete={handleStepComplete} />;
  }

  if (sosActive) {
    return (
      <div className="min-h-screen bg-red-950 flex flex-col items-center justify-center p-4">
        <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 1, repeat: Infinity }} className="text-6xl mb-4">🆘</motion.div>
        <h2 className="text-2xl font-display font-bold text-red-400 mb-2">SOS Active</h2>
        <p className="text-sm text-red-300/60 mb-6 text-center">Admin has been notified of your location</p>
        <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
          onClick={() => setSosActive(false)}
          className="px-6 py-2.5 rounded-xl bg-white/10 text-white text-sm"
        >Cancel SOS</motion.button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-midnight flex flex-col">
      <div className="glass-strong border-b border-white/10 px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="text-sm font-display font-bold text-white/80">Orbit</span>
          <StatusBadge status={isPaused ? 'idle' : 'live'} showDot pulse={!isPaused} />
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-white/60">{staffInfo?.name}</span>
          {!USE_FIREBASE && offlineQueue.queueSize > 0 && (
            <span className="text-xs text-amber px-2 py-1 rounded-full bg-amber/10 border border-amber/20 font-mono">
              {offlineQueue.queueSize} q
            </span>
          )}
        </div>
      </div>

      <div className="fixed top-16 left-0 right-0 z-50 px-4 space-y-2">
        <AnimatePresence>
          {notifications.map(n => (
            <motion.div key={n.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
              className={`glass rounded-xl p-3 text-sm border-l-4 ${
                n.type === 'ping' ? 'border-neon-blue bg-neon-blue/5' :
                n.type === 'broadcast' ? 'border-neon-purple bg-neon-purple/5' :
                'border-neon-green bg-neon-green/5'
              }`}
            ><p className="text-white/80">{n.message}</p></motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-4">
        {shiftId && <ShiftTimer />}
        <PulseIndicator isTracking={geo.isTracking} isPaused={isPaused} gpsAccuracy={geo.accuracy} />
        <div className="w-full max-w-xs space-y-3 mt-4">
          <BatteryMonitor percentage={battery.percentage} isCharging={battery.isCharging} />
          <GlassCard className="!p-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-white/30">Lat</span><p className="font-mono">{geo.lat?.toFixed(5) || '—'}</p></div>
              <div><span className="text-white/30">Lng</span><p className="font-mono">{geo.lng?.toFixed(5) || '—'}</p></div>
              <div><span className="text-white/30">Speed</span><p className="font-mono">{geo.speed != null ? `${(geo.speed * 3.6).toFixed(1)} km/h` : '—'}</p></div>
              <div><span className="text-white/30">Accuracy</span><p className="font-mono">{geo.accuracy ? `±${Math.round(geo.accuracy)}m` : '—'}</p></div>
            </div>
            {geo.error && (
              <div className="mt-2 text-xs text-red-400 bg-red-400/10 p-2 rounded border border-red-400/20">
                GPS Error: {geo.error}. Please ensure location permissions are granted and device location services are enabled.
              </div>
            )}
            {!geo.lat && !geo.error && (
              <div className="mt-2 text-xs text-amber bg-amber/10 p-2 rounded border border-amber/20 text-center">
                Acquiring GPS signal...
              </div>
            )}
          </GlassCard>
          <div className="flex items-center justify-between text-xs text-white/40 px-1">
            <span>🔒 WakeLock: {wakeLock.isHeld ? 'Active' : 'Off'}</span>
            <span>🎵 Background: {silentAudio.isPlaying ? 'Active' : 'Off'}</span>
          </div>
        </div>
      </div>

      <div className="glass-strong border-t border-white/10">
        <div className="flex gap-3 px-4 py-4">
          <motion.button whileTap={{ scale: 0.95 }}
            onClick={() => setIsPaused(p => !p)}
            className={`flex-1 py-3 rounded-xl text-sm font-semibold transition-all ${
              isPaused ? 'bg-neon-green/20 text-neon-green border border-neon-green/40 shadow-[0_0_15px_rgba(57,255,20,0.2)]' : 'bg-amber/20 text-amber border border-amber/40 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
            }`}
          >{isPaused ? 'Resume Tracking' : 'Pause Tracking'}</motion.button>
          
          <motion.button 
            onPointerDown={handleSosPointerDown}
            onPointerUp={handleSosPointerUp}
            onPointerLeave={handleSosPointerUp}
            animate={{ scale: sosHolding ? 0.95 : 1, backgroundColor: sosHolding ? 'rgba(239,68,68,0.4)' : 'rgba(239,68,68,0.1)' }}
            className="relative py-3 px-6 rounded-xl border border-red-500/50 text-red-400 text-sm font-bold overflow-hidden"
          >
            <span className="relative z-10">{sosHolding ? 'Hold...' : 'SOS'}</span>
            {sosHolding && (
              <motion.div 
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 1.5, ease: 'linear' }}
                className="absolute inset-0 bg-red-500/30 z-0"
              />
            )}
          </motion.button>
        </div>
        <EndShiftButton onEndShift={handleEndShift} />
      </div>
    </div>
  );
}

function ShiftTimer() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(interval);
  }, []);
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60);
  const s = elapsed % 60;
  return <p className="text-xs text-white/30 font-mono mb-2">{String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}</p>;
}

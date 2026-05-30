import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import GlassCard from '../shared/GlassCard';

export default function GeofencePanel({ staffList = {}, onClose }) {
  const [geofences, setGeofences] = useState([]);
  const [newZone, setNewZone] = useState({ name: '', lat: '', lng: '', radius: 100, type: 'zone' });

  useEffect(() => {
    fetch('/api/staff')
      .then(r => r.json())
      .then(staff => {
        const initialGeofences = staff.slice(0, 3).map((s, i) => ({
          id: `zone_${i}`,
          name: `${s.name}'s Zone`,
          lat: 0,
          lng: 0,
          radius: 100,
          type: 'zone',
        }));
        setGeofences(initialGeofences);
      })
      .catch(() => {});
  }, []);

  const activeStaff = Object.values(staffList).filter(s => s.lat && s.lng);

  function addGeofence() {
    if (!newZone.name || !newZone.lat || !newZone.lng) return;
    setGeofences(prev => [...prev, { ...newZone, id: `zone_${Date.now()}`, lat: parseFloat(newZone.lat), lng: parseFloat(newZone.lng), radius: parseFloat(newZone.radius) }]);
    setNewZone({ name: '', lat: '', lng: '', radius: 100, type: 'zone' });
  }

  function removeGeofence(id) {
    setGeofences(prev => prev.filter(g => g.id !== id));
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[3000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <GlassCard className="w-full max-w-lg p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-display font-semibold">Geofence Manager</h2>
          <button onClick={onClose} className="text-white/30 hover:text-white/60">&times;</button>
        </div>

        {/* Active staff that can be used for zone centers */}
        {activeStaff.length > 0 && (
          <div className="mb-4">
            <h3 className="text-xs text-white/30 uppercase mb-2">Quick add from active staff</h3>
            <div className="flex flex-wrap gap-2">
              {activeStaff.map(s => (
                <button
                  key={s.id || s.staffId}
                  onClick={() => setNewZone(prev => ({ ...prev, name: `${s.name}'s Area`, lat: s.lat, lng: s.lng }))}
                  className="px-2 py-1 rounded-lg text-xs bg-white/5 text-white/50 hover:bg-white/10 border border-white/5"
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Add new geofence */}
        <div className="space-y-2 mb-4 p-3 glass rounded-xl">
          <h3 className="text-xs text-white/40 mb-2">Create New Zone</h3>
          <div className="grid grid-cols-2 gap-2">
            <input value={newZone.name} onChange={e => setNewZone(p => ({ ...p, name: e.target.value }))} placeholder="Zone name" className="col-span-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white text-xs placeholder-white/20 focus:outline-none focus:border-neon-green/50" />
            <input value={newZone.lat} onChange={e => setNewZone(p => ({ ...p, lat: e.target.value }))} placeholder="Latitude" type="number" step="any" className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white text-xs placeholder-white/20 focus:outline-none focus:border-neon-green/50" />
            <input value={newZone.lng} onChange={e => setNewZone(p => ({ ...p, lng: e.target.value }))} placeholder="Longitude" type="number" step="any" className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white text-xs placeholder-white/20 focus:outline-none focus:border-neon-green/50" />
            <input value={newZone.radius} onChange={e => setNewZone(p => ({ ...p, radius: e.target.value }))} placeholder="Radius (m)" type="number" className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white text-xs placeholder-white/20 focus:outline-none focus:border-neon-green/50" />
            <select value={newZone.type} onChange={e => setNewZone(p => ({ ...p, type: e.target.value }))} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white text-xs focus:outline-none focus:border-neon-green/50">
              <option value="zone">Zone</option>
              <option value="restricted">Restricted</option>
              <option value="safe_zone">Safe Zone</option>
            </select>
          </div>
          <button onClick={addGeofence} className="w-full py-1.5 rounded-lg text-xs bg-neon-green/20 text-neon-green border border-neon-green/30 hover:bg-neon-green/30 mt-2">
            Add Zone
          </button>
        </div>

        {/* Existing geofences */}
        <div>
          <h3 className="text-xs text-white/30 uppercase mb-2">Zones ({geofences.length})</h3>
          <div className="space-y-2">
            {geofences.map(zone => (
              <div key={zone.id} className="flex items-center justify-between p-2 glass rounded-xl text-xs">
                <div>
                  <p className="font-medium text-white/70">{zone.name}</p>
                  <p className="text-white/30">{zone.lat?.toFixed(4)}, {zone.lng?.toFixed(4)} | {zone.radius}m</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                    zone.type === 'safe_zone' ? 'bg-neon-green/10 text-neon-green' :
                    zone.type === 'restricted' ? 'bg-red-500/10 text-red-400' :
                    'bg-neon-blue/10 text-neon-blue'
                  }`}>{zone.type}</span>
                  <button onClick={() => removeGeofence(zone.id)} className="text-red-400/50 hover:text-red-400">✕</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </GlassCard>
    </motion.div>
  );
}

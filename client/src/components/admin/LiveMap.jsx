import { useEffect, useRef, useMemo, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { motion } from 'framer-motion';
import StatusBadge from '../shared/StatusBadge';
import BatteryIcon from '../shared/BatteryIcon';
import { callStaff, openWhatsApp } from '../../utils/whatsapp';

function createMarkerIcon(color, isSos = false) {
  const size = isSos ? 20 : 14;
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div style="
        width: ${size * 2}px; height: ${size * 2}px;
        background: ${color}22;
        border: 2px solid ${color};
        border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 0 15px ${color}44, 0 0 30px ${color}22;
        ${isSos ? 'animation: mapPulse 1s ease-in-out infinite;' : ''}
      ">
        <div style="
          width: ${size}px; height: ${size}px;
          background: ${color};
          border-radius: 50%;
          ${isSos ? 'animation: mapPulse 1s ease-in-out infinite;' : ''}
        "></div>
      </div>
    `,
    iconSize: [size * 2, size * 2],
    iconAnchor: [size, size],
  });
}

function StaffMarker({ staff, isSelected, onClick }) {
  const markerRef = useRef(null);
  const color = staff.sos ? '#ef4444' : staff.status === 'moving' ? '#00d4ff' : staff.status === 'live' ? '#39ff14' : '#6b7280';
  const icon = useMemo(() => createMarkerIcon(color, staff.sos), [color, staff.sos]);

  useEffect(() => {
    if (markerRef.current && staff.lat && staff.lng) {
      markerRef.current.setLatLng([staff.lat, staff.lng]);
    }
  }, [staff.lat, staff.lng]);

  if (!staff.lat || !staff.lng) return null;

  return (
    <Marker
      ref={markerRef}
      position={[staff.lat, staff.lng]}
      icon={icon}
      eventHandlers={{ click: () => onClick?.(staff) }}
    >
      <Popup>
        <div className="min-w-[220px] p-1">
          <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
            <h3 className="font-display font-bold text-base tracking-wide text-white/90">{staff.name}</h3>
            <StatusBadge status={staff.status} pulse={staff.status === 'live' || staff.status === 'moving'} />
          </div>
          <div className="space-y-2 text-sm text-white/70 mb-4">
            {staff.speed != null && (
              <div className="flex justify-between items-center">
                <span className="text-white/40">Speed</span>
                <span className="font-mono bg-white/5 px-2 py-0.5 rounded">{(staff.speed * 3.6).toFixed(1)} km/h</span>
              </div>
            )}
            {staff.batteryLevel != null && (
              <div className="flex justify-between items-center">
                <span className="text-white/40">Battery</span>
                <BatteryIcon level={staff.batteryLevel * 100} isCharging={staff.isCharging} />
              </div>
            )}
            {staff.phone && (
              <div className="flex justify-between items-center mt-1">
                <span className="text-white/40">Phone</span>
                <span className="font-mono">{staff.phone}</span>
              </div>
            )}
            {staff.deviceInfo && Object.keys(staff.deviceInfo).length > 0 && (
              <div className="mt-2 pt-2 border-t border-white/5 space-y-1">
                <p className="text-[10px] text-white/40 uppercase tracking-widest mb-1">Device Info</p>
                {staff.deviceInfo.platform && (
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-white/40">OS</span>
                    <span>{staff.deviceInfo.platform}</span>
                  </div>
                )}
                {staff.deviceInfo.connection && staff.deviceInfo.connection !== 'unknown' && (
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-white/40">Network</span>
                    <span className="uppercase">{staff.deviceInfo.connection}</span>
                  </div>
                )}
                {staff.deviceInfo.memory && staff.deviceInfo.memory !== 'unknown' && (
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-white/40">RAM</span>
                    <span>~{staff.deviceInfo.memory}GB</span>
                  </div>
                )}
                {staff.deviceInfo.screen && (
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-white/40">Screen</span>
                    <span>{staff.deviceInfo.screen}</span>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="flex gap-2 pt-2 border-t border-white/10">
            {staff.phone && (
              <>
                <button onClick={() => callStaff(staff.phone)} className="flex-1 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wide bg-neon-green/10 text-neon-green border border-neon-green/20 hover:bg-neon-green/20 transition-colors">
                  Call
                </button>
                <button onClick={() => openWhatsApp(staff.phone, `Hey ${staff.name}, checking in from Orbit.`)} className="flex-1 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wide bg-white/10 text-white border border-white/20 hover:bg-white/20 transition-colors">
                  Message
                </button>
              </>
            )}
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

function AnimatedPolyline({ positions, color = '#00d4ff' }) {
  const [opacity, setOpacity] = useState(0.3);
  useEffect(() => {
    const interval = setInterval(() => setOpacity(o => o === 0.3 ? 0.8 : 0.3), 1500);
    return () => clearInterval(interval);
  }, []);
  if (!positions || positions.length < 2) return null;
  return (
    <Polyline
      positions={positions}
      pathOptions={{ color, weight: 2, opacity, dashArray: '10, 10' }}
    />
  );
}

function MapBoundsUpdater({ staffList }) {
  const map = useMap();
  const boundsSet = useRef(false);

  useEffect(() => {
    const valid = Object.values(staffList).filter(s => s.lat && s.lng);
    if (valid.length > 0 && !boundsSet.current) {
      const bounds = L.latLngBounds(valid.map(s => [s.lat, s.lng]));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      boundsSet.current = true;
    }
  }, [staffList, map]);

  return (
    <div className="absolute bottom-6 right-6 z-[1000]">
      <button 
        onClick={(e) => {
          e.preventDefault();
          const valid = Object.values(staffList).filter(s => s.lat && s.lng);
          if (valid.length > 0) {
            const bounds = L.latLngBounds(valid.map(s => [s.lat, s.lng]));
            map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
          }
        }}
        className="glass-strong rounded-full w-12 h-12 flex items-center justify-center hover:bg-white/10 transition-colors shadow-[0_0_15px_rgba(0,0,0,0.5)] border border-white/20 text-xl"
        title="Recenter Map"
      >
        🎯
      </button>
    </div>
  );
}

export default function LiveMap({ staffList = {}, selectedStaff, onSelectStaff }) {
  const staffArray = Object.values(staffList).filter(s => s.lat && s.lng);

  return (
    <MapContainer
      center={[20, 0]}
      zoom={2}
      className="h-full w-full"
      zoomControl={true}
      attributionControl={false}
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
      />

      <MapBoundsUpdater staffList={staffList} />

      {staffArray.map(staff => (
        <StaffMarker
          key={staff.id || staff.staffId}
          staff={staff}
          isSelected={selectedStaff?.id === staff.id || selectedStaff?.staffId === staff.id}
          onClick={onSelectStaff}
        />
      ))}

      {selectedStaff?.history?.length > 1 && (
        <AnimatedPolyline
          positions={(selectedStaff.history || []).map(p => [p.lat, p.lng])}
          color={selectedStaff.status === 'moving' ? '#00d4ff' : '#39ff14'}
        />
      )}
    </MapContainer>
  );
}

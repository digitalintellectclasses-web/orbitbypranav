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
        <div className="min-w-[200px]">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-sm">{staff.name}</h3>
            <StatusBadge status={staff.status} pulse={staff.status === 'live' || staff.status === 'moving'} />
          </div>
          <div className="space-y-1 text-xs text-white/60 mb-2">
            {staff.speed != null && <p>Speed: {(staff.speed * 3.6).toFixed(1)} km/h</p>}
            {staff.batteryLevel != null && <BatteryIcon level={staff.batteryLevel * 100} isCharging={staff.isCharging} />}
            {staff.phone && (
              <p className="text-white/40">{staff.phone}</p>
            )}
          </div>
          <div className="flex gap-2 mt-2">
            {staff.phone && (
              <>
                <button onClick={() => callStaff(staff.phone)} className="flex-1 px-2 py-1 rounded text-xs bg-neon-green/10 text-neon-green border border-neon-green/20 hover:bg-neon-green/20">
                  📞 Call
                </button>
                <button onClick={() => openWhatsApp(staff.phone, `Hey ${staff.name}, checking in from Orbit.`)} className="flex-1 px-2 py-1 rounded text-xs bg-neon-green/10 text-neon-green border border-neon-green/20 hover:bg-neon-green/20">
                  💬 WhatsApp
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

  return null;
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

import { motion, AnimatePresence } from 'framer-motion';
import StatusBadge from '../shared/StatusBadge';
import BatteryIcon from '../shared/BatteryIcon';
import RelativeTime from '../shared/RelativeTime';
import { callStaff, openWhatsApp } from '../../utils/whatsapp';

function StaffCard({ staff, isSelected, onClick }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ scale: 1.01 }}
      onClick={() => onClick(staff)}
      className={`glass rounded-xl p-3 cursor-pointer transition-all duration-200 border ${
        staff.sos
          ? 'border-red-500/30 bg-red-500/5'
          : isSelected
            ? 'border-neon-green/30 bg-neon-green/5'
            : 'border-transparent hover:border-white/10'
      }`}
    >
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
            staff.sos ? 'bg-red-500 animate-ping' :
            staff.status === 'moving' ? 'bg-neon-blue' :
            staff.status === 'live' ? 'bg-neon-green' : 'bg-status-offline'
          }`} />
          <span className="text-sm font-medium truncate">{staff.name}</span>
        </div>
        <StatusBadge status={staff.status} showDot={false} pulse={staff.status === 'live' || staff.status === 'moving'} />
      </div>

      <div className="flex items-center justify-between text-xs text-white/40">
        <div className="flex items-center gap-2">
          {staff.speed != null && (
            <span>{(staff.speed * 3.6).toFixed(0)} km/h</span>
          )}
          {staff.batteryLevel != null && (
            <BatteryIcon level={staff.batteryLevel * 100} isCharging={staff.isCharging} size={14} />
          )}
        </div>
        <RelativeTime timestamp={staff.lastSeen} />
      </div>

      <div className="flex gap-1.5 mt-2">
        {staff.phone && (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); callStaff(staff.phone); }}
              className="px-2 py-1 rounded text-[10px] bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/70 transition-all"
            >
              Call
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); openWhatsApp(staff.phone, `Hey ${staff.name}, checking in from Orbit.`); }}
              className="px-2 py-1 rounded text-[10px] bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/70 transition-all"
            >
              WhatsApp
            </button>
          </>
        )}
        {staff.sos && (
          <span className="px-2 py-1 rounded text-[10px] bg-red-500/20 text-red-400">SOS</span>
        )}
      </div>
    </motion.div>
  );
}

export default function StaffSidebar({ staffList = [], offlineStaff = [], selectedStaff, onSelect, onCall }) {
  return (
    <div className="p-3 space-y-3">
      {staffList.length === 0 && offlineStaff.length === 0 && (
        <div className="text-center py-8 text-white/30 text-sm">
          <p className="text-2xl mb-2">📡</p>
          <p>Waiting for staff to connect...</p>
        </div>
      )}

      {/* Active staff */}
      {staffList.length > 0 && (
        <div>
          <h3 className="text-xs text-white/30 uppercase tracking-wider mb-2 px-1">Active ({staffList.length})</h3>
          <div className="space-y-2">
            {staffList.map(staff => (
              <StaffCard
                key={staff.id || staff.staffId}
                staff={staff}
                isSelected={selectedStaff?.id === staff.id || selectedStaff?.staffId === staff.id}
                onClick={onSelect}
              />
            ))}
          </div>
        </div>
      )}

      {/* Idle/offline */}
      {offlineStaff.length > 0 && (
        <div>
          <h3 className="text-xs text-white/20 uppercase tracking-wider mb-2 px-1">Offline ({offlineStaff.length})</h3>
          <div className="space-y-2 opacity-60">
            {offlineStaff.map(staff => (
              <StaffCard
                key={staff.id || staff.staffId}
                staff={staff}
                isSelected={selectedStaff?.id === staff.id}
                onClick={onSelect}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const TYPE_STYLES = {
  online: { dot: 'bg-neon-green', label: 'Online' },
  offline: { dot: 'bg-status-offline', label: 'Offline' },
  status: { dot: 'bg-amber', label: 'Status' },
  sos: { dot: 'bg-red-500', label: 'SOS' },
};

export default function ActivityLog({ log = [] }) {
  const [collapsed, setCollapsed] = useState(true);

  const display = collapsed ? log.slice(0, 10) : log;

  return (
    <div className="p-3">
      <button
        onClick={() => setCollapsed(c => !c)}
        className="flex items-center justify-between w-full text-xs text-white/30 uppercase tracking-wider mb-2"
      >
        <span>Activity Log ({log.length})</span>
        <span>{collapsed ? '▼' : '▲'}</span>
      </button>

      <div className="space-y-1 max-h-40 overflow-y-auto">
        <AnimatePresence>
          {display.map((entry) => {
            const style = TYPE_STYLES[entry.type] || { dot: 'bg-white/20', label: entry.type };
            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-start gap-2 text-xs py-1"
              >
                <div className={`w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0 ${style.dot}`} />
                <div className="flex-1 min-w-0">
                  <span className="text-white/60">{entry.staffName || 'Unknown'}</span>
                  {' '}
                  <span className="text-white/30">{style.label}</span>
                  {entry.detail && <span className="text-white/20 ml-1">{entry.detail}</span>}
                </div>
                <span className="text-white/20 flex-shrink-0">
                  {entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

import { motion } from 'framer-motion';

const STATUS_STYLES = {
  live: 'bg-neon-green/20 text-neon-green border-neon-green/30 shadow-[0_0_10px_rgba(57,255,20,0.2)]',
  moving: 'bg-neon-blue/20 text-neon-blue border-neon-blue/30 shadow-[0_0_10px_rgba(0,212,255,0.2)]',
  idle: 'bg-amber/20 text-amber border-amber/30 shadow-[0_0_10px_rgba(245,158,11,0.2)]',
  offline: 'bg-status-offline/20 text-status-offline border-status-offline/30',
};

const STATUS_DOTS = {
  live: 'bg-neon-green shadow-[0_0_6px_rgba(57,255,20,0.8)]',
  moving: 'bg-neon-blue shadow-[0_0_6px_rgba(0,212,255,0.8)]',
  idle: 'bg-amber shadow-[0_0_6px_rgba(245,158,11,0.8)]',
  offline: 'bg-status-offline',
};

export default function StatusBadge({ status = 'offline', showDot = true, pulse = false, className = '' }) {
  const s = status?.toLowerCase() || 'offline';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_STYLES[s] || STATUS_STYLES.offline} ${className}`}>
      {showDot && (
        <motion.span
          animate={pulse ? { scale: [1, 1.3, 1], opacity: [1, 0.7, 1] } : {}}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className={`w-1.5 h-1.5 rounded-full ${STATUS_DOTS[s] || STATUS_DOTS.offline}`}
        />
      )}
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </span>
  );
}

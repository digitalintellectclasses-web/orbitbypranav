import { motion } from 'framer-motion';

export default function PulseIndicator({ isTracking = false, isPaused = false, gpsAccuracy = null }) {
  const isActive = isTracking && !isPaused;

  return (
    <div className="relative flex flex-col items-center justify-center py-8">
      {/* Outer rings */}
      {isActive && (
        <>
          <motion.div
            animate={{ scale: [1, 1.5, 1], opacity: [0.3, 0, 0.3] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute w-40 h-40 rounded-full border border-neon-green/20"
          />
          <motion.div
            animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
            className="absolute w-32 h-32 rounded-full border border-neon-green/30"
          />
          <motion.div
            animate={{ scale: [1, 1.2, 1], opacity: [0.7, 0.2, 0.7] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
            className="absolute w-24 h-24 rounded-full border border-neon-green/40"
          />
        </>
      )}

      {/* Core pulse */}
      <motion.div
        animate={isActive ? {
          boxShadow: [
            '0 0 20px rgba(57,255,20,0.3), 0 0 40px rgba(57,255,20,0.1)',
            '0 0 40px rgba(57,255,20,0.6), 0 0 80px rgba(57,255,20,0.2)',
            '0 0 20px rgba(57,255,20,0.3), 0 0 40px rgba(57,255,20,0.1)',
          ],
        } : {}}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        className={`relative w-20 h-20 rounded-full flex items-center justify-center ${
          isActive
            ? 'bg-neon-green/20 glow-green'
            : isPaused
              ? 'bg-amber/20'
              : 'bg-white/5'
        }`}
      >
        <motion.div
          animate={isActive ? { scale: [1, 1.1, 1] } : {}}
          transition={{ duration: 1.5, repeat: Infinity }}
          className={`w-12 h-12 rounded-full flex items-center justify-center ${
            isActive ? 'bg-neon-green/30' : isPaused ? 'bg-amber/30' : 'bg-white/10'
          }`}
        >
          <span className="text-2xl">
            {isActive ? '🟢' : isPaused ? '⏸' : '⚫'}
          </span>
        </motion.div>
      </motion.div>

      {/* Labels */}
      <p className="mt-4 text-lg font-display font-semibold">
        {isActive ? 'Live' : isPaused ? 'Paused' : 'Offline'}
      </p>
      {gpsAccuracy && (
        <p className="text-xs text-white/40 mt-1">
          GPS: ±{Math.round(gpsAccuracy)}m
        </p>
      )}
    </div>
  );
}

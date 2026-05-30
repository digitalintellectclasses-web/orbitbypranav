import { motion } from 'framer-motion';
import BatteryIcon from '../shared/BatteryIcon';

export default function BatteryMonitor({ percentage, isCharging }) {
  if (percentage === null) return null;

  const low = percentage <= 20;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`glass rounded-xl px-4 py-3 flex items-center justify-between ${
        low ? 'border-red-500/30 bg-red-500/10' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <BatteryIcon level={percentage} isCharging={isCharging} size={24} />
        <div>
          <p className="text-sm font-medium">{percentage}%</p>
          <p className="text-xs text-white/40">{isCharging ? 'Charging' : 'Battery'}</p>
        </div>
      </div>
      {low && (
        <motion.span
          animate={{ opacity: [1, 0.5, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="text-xs text-red-400"
        >
          Low Battery
        </motion.span>
      )}
    </motion.div>
  );
}

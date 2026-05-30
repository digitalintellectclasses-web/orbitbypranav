import { useState } from 'react';
import { motion } from 'framer-motion';

export default function EndShiftButton({ onEndShift }) {
  const [confirming, setConfirming] = useState(false);
  const [ending, setEnding] = useState(false);

  async function handleEnd() {
    setEnding(true);
    try {
      await onEndShift?.();
    } catch (err) {
      console.error('End shift error:', err);
    }
    setEnding(false);
    setConfirming(false);
  }

  return (
    <div className="px-4 pb-4">
      {!confirming ? (
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setConfirming(true)}
          className="w-full py-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 font-display font-semibold text-sm shadow-[0_0_15px_rgba(239,68,68,0.1)] hover:bg-red-500/20 hover:shadow-[0_0_20px_rgba(239,68,68,0.2)] transition-all"
          disabled={ending}
        >
          End Shift
        </motion.button>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-xl p-4 border border-red-500/30"
        >
          <p className="text-sm text-center mb-3">End your shift? Tracking will stop immediately.</p>
          <div className="flex gap-3">
            <button
              onClick={() => setConfirming(false)}
              className="flex-1 py-2 rounded-lg bg-white/5 text-white/60 text-sm hover:bg-white/10"
              disabled={ending}
            >
              Cancel
            </button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleEnd}
              disabled={ending}
              className="flex-1 py-2 rounded-lg bg-red-500/20 text-red-400 text-sm font-medium border border-red-500/30"
            >
              {ending ? 'Ending...' : 'Confirm End'}
            </motion.button>
          </div>
        </motion.div>
      )}
    </div>
  );
}

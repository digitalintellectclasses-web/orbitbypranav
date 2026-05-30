import { useState } from 'react';
import { motion } from 'framer-motion';
import GlassCard from '../shared/GlassCard';
import { io } from 'socket.io-client';
import { SOCKET_URL, USE_FIREBASE } from '../../utils/constants';
import { db, ref, push } from '../../firebase';

const QUICK_MESSAGES = [
  'Return to base for debrief',
  'Weather alert — seek shelter',
  'Shift extended by 1 hour',
  'Client requested immediate contact',
  'Standby for new assignment',
  'Lunch break window open',
];

export default function BroadcastModal({ onClose }) {
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  function handleSend() {
    if (!message.trim()) return;

    if (USE_FIREBASE) {
      push(ref(db, 'broadcasts'), { message: message.trim(), timestamp: Date.now() });
      setSent(true);
      setTimeout(() => onClose?.(), 1500);
    } else {
      const socket = io(SOCKET_URL);
      socket.on('connect', () => {
        socket.emit('admin:broadcast', { message: message.trim() });
        setSent(true);
        setTimeout(() => { socket.disconnect(); onClose?.(); }, 1500);
      });
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[3000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <GlassCard className="w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-display font-semibold">Broadcast</h2>
          <button onClick={onClose} className="text-white/30 hover:text-white/60">&times;</button>
        </div>

        {sent ? (
          <div className="text-center py-8">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-4xl mb-2">📢</motion.div>
            <p className="text-neon-green">Broadcast sent to all active staff!</p>
          </div>
        ) : (
          <div className="space-y-4">
            <textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Type your broadcast message..." rows={3}
              className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-sm placeholder-white/20 focus:outline-none focus:border-neon-green/50 resize-none" />
            <div>
              <h3 className="text-xs text-white/30 uppercase mb-2">Quick messages</h3>
              <div className="flex flex-wrap gap-2">
                {QUICK_MESSAGES.map(msg => (
                  <button key={msg} onClick={() => setMessage(msg)}
                    className="px-2 py-1 rounded-lg text-xs bg-white/5 text-white/50 hover:bg-white/10 border border-white/5">{msg}</button>
                ))}
              </div>
            </div>
            <motion.button whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
              onClick={handleSend} disabled={!message.trim()}
              className="w-full py-2.5 rounded-xl bg-neon-blue/20 border border-neon-blue/30 text-neon-blue font-medium text-sm disabled:opacity-30 disabled:cursor-not-allowed">
              Send Broadcast
            </motion.button>
          </div>
        )}
      </GlassCard>
    </motion.div>
  );
}

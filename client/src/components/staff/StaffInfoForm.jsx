import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import GlassCard from '../shared/GlassCard';

export default function StaffInfoForm({ onSubmit }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const navigate = useNavigate();

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    localStorage.setItem('orbit_staff_name', name.trim());
    localStorage.setItem('orbit_staff_phone', phone.trim());
    onSubmit?.({ name: name.trim(), phone: phone.trim() });
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <GlassCard className="w-full max-w-md p-6 md:p-8">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-display font-bold text-neon-green">Project Orbit</h2>
          <p className="text-white/50 text-sm mt-1">Enter your details to start</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-white/40 mb-1">Your Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Alex Rivera"
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm placeholder-white/20 focus:outline-none focus:border-neon-green/50 transition-all"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-white/40 mb-1">Phone (optional)</label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="+1 234 567 890"
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm placeholder-white/20 focus:outline-none focus:border-neon-green/50 transition-all"
            />
          </div>
          <div className="pt-2 space-y-3">
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={!name.trim()}
              className="w-full py-3 rounded-xl bg-neon-green/20 border border-neon-green/30 text-neon-green font-display font-semibold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-neon-green/30 transition-all"
            >
              Start Setup →
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="button"
              onClick={() => navigate('/admin')}
              className="w-full py-3 rounded-xl bg-white/5 border border-white/10 text-white/70 font-display font-semibold hover:bg-white/10 transition-all"
            >
              Open Admin Dashboard
            </motion.button>
          </div>
        </form>
      </GlassCard>
    </div>
  );
}

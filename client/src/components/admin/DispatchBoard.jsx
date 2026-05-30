import { useState } from 'react';
import { motion } from 'framer-motion';
import GlassCard from '../shared/GlassCard';
import { io } from 'socket.io-client';
import { SOCKET_URL, USE_FIREBASE } from '../../utils/constants';
import { db, ref, push } from '../../firebase';

const JOB_TEMPLATES = [
  { title: 'Package Delivery', priority: 'normal', icon: '📦' },
  { title: 'Site Inspection', priority: 'high', icon: '🔍' },
  { title: 'Emergency Service', priority: 'urgent', icon: '🚨' },
  { title: 'Supply Pickup', priority: 'normal', icon: '📋' },
  { title: 'Client Meeting', priority: 'high', icon: '🤝' },
  { title: 'Maintenance Call', priority: 'normal', icon: '🔧' },
];

export default function DispatchBoard({ staffList = {}, onClose }) {
  const [selectedJob, setSelectedJob] = useState(null);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [customJob, setCustomJob] = useState('');
  const [dispatched, setDispatched] = useState(false);

  const activeStaff = Object.values(staffList).filter(s => s.status !== 'offline');

  function handleDispatch() {
    const job = selectedJob || { title: customJob, priority: 'normal', icon: '📋' };
    const staffId = selectedStaff.id || selectedStaff.staffId;

    if (USE_FIREBASE) {
      push(ref(db, `dispatches/${staffId}`), { job, staffId, timestamp: Date.now() });
      setDispatched(true);
      setTimeout(() => onClose?.(), 1500);
    } else {
      const socket = io(SOCKET_URL);
      socket.on('connect', () => {
        socket.emit('dispatch:assign', { staffId, job });
        setDispatched(true);
        setTimeout(() => { socket.disconnect(); onClose?.(); }, 1500);
      });
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      className="fixed inset-0 z-[3000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <GlassCard className="w-full max-w-lg p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-display font-semibold">Dispatch Board</h2>
          <button onClick={onClose} className="text-white/30 hover:text-white/60">&times;</button>
        </div>

        {dispatched ? (
          <div className="text-center py-8">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-4xl mb-2">✅</motion.div>
            <p className="text-neon-green">Job dispatched successfully!</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs text-white/30 uppercase mb-2">Assign to</h3>
              <div className="grid grid-cols-2 gap-2">
                {activeStaff.map(staff => (
                  <button key={staff.id || staff.staffId} onClick={() => setSelectedStaff(staff)}
                    className={`p-2 rounded-xl text-left text-xs transition-all ${
                      selectedStaff?.id === staff.id || selectedStaff?.staffId === staff.id
                        ? 'bg-neon-green/20 border border-neon-green/30' : 'bg-white/5 border border-white/5 hover:bg-white/10'
                    }`}>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${staff.status === 'moving' ? 'bg-neon-blue' : 'bg-neon-green'}`} />
                      <span className="font-medium">{staff.name}</span>
                    </div>
                    {staff.speed != null && <p className="text-white/30 mt-0.5">{(staff.speed * 3.6).toFixed(0)} km/h</p>}
                  </button>
                ))}
              </div>
              {activeStaff.length === 0 && <p className="text-white/20 text-xs text-center py-4">No active staff</p>}
            </div>

            <div>
              <h3 className="text-xs text-white/30 uppercase mb-2">Job type</h3>
              <div className="grid grid-cols-3 gap-2">
                {JOB_TEMPLATES.map(job => (
                  <button key={job.title} onClick={() => { setSelectedJob(job); setCustomJob(''); }}
                    className={`p-2 rounded-xl text-center text-xs transition-all ${
                      selectedJob?.title === job.title ? 'bg-neon-blue/20 border border-neon-blue/30' : 'bg-white/5 border border-white/5 hover:bg-white/10'
                    }`}>
                    <span className="text-lg">{job.icon}</span>
                    <p className="mt-1 text-white/70">{job.title}</p>
                    <span className={`text-[10px] ${job.priority === 'urgent' ? 'text-red-400' : job.priority === 'high' ? 'text-amber' : 'text-white/30'}`}>{job.priority}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs text-white/30 uppercase mb-2">Or custom</h3>
              <input type="text" value={customJob} onChange={e => { setCustomJob(e.target.value); setSelectedJob(null); }}
                placeholder="Describe the job..." className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-sm placeholder-white/20 focus:outline-none focus:border-neon-green/50" />
            </div>

            <motion.button whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
              onClick={handleDispatch} disabled={!selectedStaff || (!selectedJob && !customJob.trim())}
              className="w-full py-3 rounded-xl bg-neon-green/20 border border-neon-green/30 text-neon-green font-display font-semibold text-sm disabled:opacity-30 disabled:cursor-not-allowed">
              Dispatch Job
            </motion.button>
          </div>
        )}
      </GlassCard>
    </motion.div>
  );
}

import { motion } from 'framer-motion';

export default function GlassCard({ children, className = '', glow = false, onClick, animate = true }) {
  return (
    <motion.div
      initial={animate ? { opacity: 0, y: 20 } : false}
      animate={animate ? { opacity: 1, y: 0 } : false}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      whileHover={onClick ? { scale: 1.02 } : undefined}
      onClick={onClick}
      className={`glass rounded-2xl p-4 ${glow ? 'glow-green' : ''} transition-all duration-300 ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {children}
    </motion.div>
  );
}

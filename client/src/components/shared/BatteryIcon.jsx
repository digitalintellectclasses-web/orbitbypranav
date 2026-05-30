export default function BatteryIcon({ level = 100, isCharging = false, size = 20 }) {
  const pct = Math.max(0, Math.min(100, level));
  const fillColor = pct > 50 ? '#39ff14' : pct > 20 ? '#f59e0b' : '#ef4444';

  return (
    <div className="inline-flex items-center gap-1" title={`${pct}%${isCharging ? ' (charging)' : ''}`}>
      <svg width={size} height={size * 0.5} viewBox="0 0 24 12" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="0.5" y="0.5" width="20" height="11" rx="2" stroke="rgba(255,255,255,0.3)" fill="rgba(255,255,255,0.05)" />
        <rect x="2" y="2" width={16 * (pct / 100)} height="8" rx="1" fill={fillColor} />
        <rect x="21" y="3.5" width="2.5" height="5" rx="1" fill="rgba(255,255,255,0.2)" />
      </svg>
      <span className="text-xs font-medium" style={{ color: fillColor }}>{pct}%</span>
      {isCharging && <span className="text-xs text-neon-green">⚡</span>}
    </div>
  );
}

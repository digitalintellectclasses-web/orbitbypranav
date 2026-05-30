import { useState, useEffect } from 'react';

export default function RelativeTime({ timestamp }) {
  const [label, setLabel] = useState('');

  useEffect(() => {
    function update() {
      if (!timestamp) { setLabel('Never'); return; }
      const diff = Date.now() - new Date(timestamp).getTime();
      const secs = Math.floor(diff / 1000);
      if (secs < 5) { setLabel('Just now'); return; }
      if (secs < 60) { setLabel(`${secs}s ago`); return; }
      const mins = Math.floor(secs / 60);
      if (mins < 60) { setLabel(`${mins}m ago`); return; }
      const hours = Math.floor(mins / 60);
      if (hours < 24) { setLabel(`${hours}h ago`); return; }
      setLabel(`${Math.floor(hours / 24)}d ago`);
    }
    update();
    const interval = setInterval(update, 5000);
    return () => clearInterval(interval);
  }, [timestamp]);

  return <span className="text-white/50 text-xs">{label}</span>;
}

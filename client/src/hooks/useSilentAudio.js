import { useState, useCallback, useRef } from 'react';

export default function useSilentAudio() {
  const [isPlaying, setIsPlaying] = useState(false);
  const ctxRef = useRef(null);
  const oscRef = useRef(null);
  const gainRef = useRef(null);

  const start = useCallback(() => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;

      ctxRef.current = new AudioContext();
      oscRef.current = ctxRef.current.createOscillator();
      gainRef.current = ctxRef.current.createGain();

      oscRef.current.type = 'sine';
      oscRef.current.frequency.setValueAtTime(20, ctxRef.current.currentTime);
      gainRef.current.gain.setValueAtTime(0, ctxRef.current.currentTime);

      oscRef.current.connect(gainRef.current);
      gainRef.current.connect(ctxRef.current.destination);
      oscRef.current.start();

      setIsPlaying(true);
    } catch (err) {
      console.warn('[SilentAudio] Could not start:', err.message);
    }
  }, []);

  const stop = useCallback(() => {
    try {
      if (oscRef.current) {
        oscRef.current.stop();
        oscRef.current = null;
      }
      if (ctxRef.current) {
        ctxRef.current.close();
        ctxRef.current = null;
      }
      setIsPlaying(false);
    } catch (err) {
      console.warn('[SilentAudio] Could not stop:', err.message);
    }
  }, []);

  return { isPlaying, start, stop };
}

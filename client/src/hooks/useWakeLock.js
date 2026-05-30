import { useState, useCallback, useEffect } from 'react';

export default function useWakeLock() {
  const [isHeld, setIsHeld] = useState(false);
  const [error, setError] = useState(null);
  const wakeLockRef = { current: null };

  const request = useCallback(async () => {
    if (!navigator.wakeLock) {
      setError('Wake Lock API not supported');
      return false;
    }
    try {
      wakeLockRef.current = await navigator.wakeLock.request('screen');
      setIsHeld(true);
      setError(null);

      wakeLockRef.current.addEventListener('release', () => {
        setIsHeld(false);
      });

      return true;
    } catch (err) {
      setError(err.message);
      setIsHeld(false);
      return false;
    }
  }, []);

  const release = useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
        setIsHeld(false);
      } catch (err) {
        setError(err.message);
      }
    }
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !wakeLockRef.current) {
        request();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      release();
    };
  }, [request, release]);

  return { isHeld, error, request, release };
}

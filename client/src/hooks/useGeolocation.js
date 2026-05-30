import { useState, useEffect, useRef, useCallback } from 'react';
import { GPS_INTERVAL_MS } from '../utils/constants';

export default function useGeolocation({ enabled = false, onPosition } = {}) {
  const [state, setState] = useState({
    lat: null,
    lng: null,
    accuracy: null,
    altitude: null,
    speed: null,
    heading: null,
    error: null,
    permission: null,
    isTracking: false,
  });
  const watchIdRef = useRef(null);
  const intervalRef = useRef(null);
  const lastSentRef = useRef(null);

  const requestPermission = useCallback(async () => {
    try {
      const result = await navigator.permissions.query({ name: 'geolocation' });
      setState(s => ({ ...s, permission: result.state }));
      return result.state;
    } catch {
      return 'prompt';
    }
  }, []);

  const startTracking = useCallback(() => {
    if (!navigator.geolocation) {
      setState(s => ({ ...s, error: 'Geolocation not supported' }));
      return;
    }

    setState(s => ({ ...s, isTracking: true, error: null }));

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, accuracy, altitude, speed, heading } = position.coords;
        setState(s => ({
          ...s,
          lat: latitude,
          lng: longitude,
          accuracy,
          altitude,
          speed,
          heading,
          error: null,
        }));

        const now = Date.now();
        if (onPosition && (!lastSentRef.current || now - lastSentRef.current >= GPS_INTERVAL_MS)) {
          onPosition({
            lat: latitude,
            lng: longitude,
            speed,
            heading,
            accuracy,
            altitude,
          });
          lastSentRef.current = now;
        }
      },
      (err) => {
        setState(s => ({ ...s, error: err.message }));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 1000,
      }
    );
  }, [onPosition]);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    lastSentRef.current = null;
    setState(s => ({ ...s, isTracking: false }));
  }, []);

  useEffect(() => {
    if (enabled) {
      startTracking();
    } else {
      stopTracking();
    }
    return stopTracking;
  }, [enabled, startTracking, stopTracking]);

  return { ...state, requestPermission, startTracking, stopTracking };
}

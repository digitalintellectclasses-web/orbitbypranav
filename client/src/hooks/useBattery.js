import { useState, useEffect, useCallback } from 'react';

export default function useBattery() {
  const [state, setState] = useState({
    level: null,
    isCharging: false,
    chargingTime: null,
    dischargingTime: null,
    supported: false,
  });

  const updateBattery = useCallback((battery) => {
    setState({
      level: battery.level,
      isCharging: battery.charging,
      chargingTime: battery.chargingTime,
      dischargingTime: battery.dischargingTime,
      supported: true,
    });
  }, []);

  useEffect(() => {
    if (!navigator.getBattery) {
      setState(s => ({ ...s, supported: false }));
      return;
    }

    let batteryManager = null;

    navigator.getBattery().then((battery) => {
      batteryManager = battery;
      updateBattery(battery);

      battery.addEventListener('levelchange', () => updateBattery(battery));
      battery.addEventListener('chargingchange', () => updateBattery(battery));
      battery.addEventListener('chargingtimechange', () => updateBattery(battery));
      battery.addEventListener('dischargingtimechange', () => updateBattery(battery));
    });

    return () => {
      if (batteryManager) {
        batteryManager.removeEventListener('levelchange', updateBattery);
        batteryManager.removeEventListener('chargingchange', updateBattery);
      }
    };
  }, [updateBattery]);

  const percentage = state.level !== null ? Math.round(state.level * 100) : null;

  return { ...state, percentage };
}

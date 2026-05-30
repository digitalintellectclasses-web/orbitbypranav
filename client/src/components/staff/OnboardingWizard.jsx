import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import GlassCard from '../shared/GlassCard';

const STEPS = [
  {
    id: 'geolocation',
    icon: '📍',
    title: 'Location Access',
    subtitle: 'High-accuracy GPS for live tracking',
    detail: 'We need your precise location to display your position on the admin map. This uses your device\'s GPS for best accuracy.',
  },
  {
    id: 'notifications',
    icon: '🔔',
    title: 'Push Notifications',
    subtitle: 'Stay alert for shift updates',
    detail: 'Admins may send you alerts, shift changes, or urgent messages. Allow notifications to stay informed.',
  },
  {
    id: 'wakeLock',
    icon: '🌙',
    title: 'Keep Screen On',
    subtitle: 'Prevent phone from sleeping',
    detail: 'Prevents your phone from sleeping while tracking is active. This ensures continuous GPS reporting.',
  },
  {
    id: 'silentAudio',
    icon: '🎵',
    title: 'Background Persistence',
    subtitle: 'Inaudible tone keeps the app alive',
    detail: 'A silent audio loop runs in the background to prevent your browser from suspending the tracking process.',
  },
];

export default function OnboardingWizard({ onComplete, onStepComplete }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [completed, setCompleted] = useState({});
  const [errors, setErrors] = useState({});

  async function handleAllow(stepId) {
    try {
      switch (stepId) {
        case 'geolocation': {
          const perm = await navigator.permissions.query({ name: 'geolocation' });
          if (perm.state === 'denied') throw new Error('Location access denied. Please enable in browser settings.');
          await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
          });
          break;
        }
        case 'notifications': {
          if (!('Notification' in window)) throw new Error('Notifications not supported');
          const result = await Notification.requestPermission();
          if (result !== 'granted') throw new Error('Notification permission denied');
          break;
        }
        case 'wakeLock': {
          if (!navigator.wakeLock) throw new Error('Wake Lock not supported on this device');
          const lock = await navigator.wakeLock.request('screen');
          setTimeout(() => lock.release(), 100);
          break;
        }
        case 'silentAudio': {
          const AudioContext = window.AudioContext || window.webkitAudioContext;
          if (!AudioContext) throw new Error('Audio not supported');
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          gain.gain.value = 0;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          setTimeout(() => { osc.stop(); ctx.close(); }, 200);
          break;
        }
      }
      setCompleted(prev => ({ ...prev, [stepId]: true }));
      setErrors(prev => ({ ...prev, [stepId]: null }));
      onStepComplete?.(stepId, true);
    } catch (err) {
      setErrors(prev => ({ ...prev, [stepId]: err.message }));
    }
  }

  function handleSkip(stepId) {
    setCompleted(prev => ({ ...prev, [stepId]: false }));
    setErrors(prev => ({ ...prev, [stepId]: null }));
    onStepComplete?.(stepId, false);
  }

  function next() {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(s => s + 1);
    } else {
      onComplete?.();
    }
  }

  const step = STEPS[currentStep];
  const canProceed = completed[step.id] !== undefined;

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <GlassCard className="w-full max-w-md p-6 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-display font-bold">Setup Required</h2>
          <span className="text-sm text-white/50">{currentStep + 1} / {STEPS.length}</span>
        </div>

        <div className="flex gap-2 mb-6">
          {STEPS.map((s, i) => (
            <div key={s.id} className={`h-1 flex-1 rounded-full transition-all duration-300 ${i <= currentStep ? 'bg-neon-green' : 'bg-white/10'}`} />
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            <div className="text-center mb-6">
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="text-4xl mb-3"
              >
                {step.icon}
              </motion.div>
              <h3 className="text-lg font-display font-semibold mb-1">{step.title}</h3>
              <p className="text-sm text-white/60">{step.subtitle}</p>
              <p className="text-xs text-white/40 mt-2">{step.detail}</p>
            </div>

            {errors[step.id] && (
              <motion.p
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-400 text-xs text-center mb-3"
              >
                {errors[step.id]}
              </motion.p>
            )}

            {completed[step.id] && (
              <motion.p
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="text-neon-green text-center text-sm mb-3"
              >
                ✓ {step.id === 'silentAudio' ? 'Compatible' : 'Granted'}
              </motion.p>
            )}

            <div className="flex gap-3">
              {!completed[step.id] && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleAllow(step.id)}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-neon-green/20 text-neon-green border border-neon-green/30 font-medium text-sm hover:bg-neon-green/30 transition-all"
                >
                  Allow
                </motion.button>
              )}
              <button
                onClick={handleSkip.bind(null, step.id)}
                className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${completed[step.id] ? 'bg-neon-green/20 text-neon-green flex-1' : 'bg-white/5 text-white/50 hover:bg-white/10'}`}
              >
                {completed[step.id] ? 'Continue' : 'Skip'}
              </button>
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="flex justify-between mt-6 pt-4 border-t border-white/5">
          <button
            onClick={() => setCurrentStep(s => Math.max(0, s - 1))}
            disabled={currentStep === 0}
            className="text-sm text-white/40 disabled:opacity-30 hover:text-white/60"
          >
            Back
          </button>
          {canProceed && (
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={next}
              className="text-sm text-neon-green hover:text-neon-green/80 font-medium"
            >
              {currentStep < STEPS.length - 1 ? 'Next →' : 'Start Shift'}
            </motion.button>
          )}
        </div>
      </GlassCard>
    </div>
  );
}

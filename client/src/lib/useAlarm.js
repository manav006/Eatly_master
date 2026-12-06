import { useEffect, useRef, useState } from 'react';

// Repeating beep for new orders / offers. Browsers block audio until the
// user clicks, so the caller shows an "Enable sound" button.
export function useAlarm(active, storageKey = 'eatly-alarm-sound') {
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem(storageKey) === 'on');
  const contextRef = useRef(null);
  const timerRef = useRef(null);

  function ensureContext() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!contextRef.current) contextRef.current = new AudioContext();
    if (contextRef.current.state === 'suspended') contextRef.current.resume();
    return contextRef.current;
  }

  function beep() {
    const context = contextRef.current;
    if (!context || context.state !== 'running') return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.12, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.5);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.5);
  }

  function enable() {
    localStorage.setItem(storageKey, 'on');
    setSoundOn(true);
    ensureContext();
    beep();
  }

  function disable() {
    localStorage.setItem(storageKey, 'off');
    setSoundOn(false);
  }

  useEffect(() => {
    function unlock() {
      ensureContext();
    }
    document.addEventListener('pointerdown', unlock, { once: true });
    return () => document.removeEventListener('pointerdown', unlock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!soundOn || !active) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return undefined;
    }
    ensureContext();
    beep();
    timerRef.current = setInterval(beep, 3000);
    return () => {
      clearInterval(timerRef.current);
      timerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soundOn, active]);

  return { soundOn, enable, disable };
}
